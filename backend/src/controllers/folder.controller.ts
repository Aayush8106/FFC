import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { lstatSync, mkdirSync, mkdtempSync , renameSync , rmSync , rmdirSync } from 'node:fs';
import { join , dirname } from 'node:path';
import db from '../config/database.js';
import { countFoldersByUser, createFolder, deleteFolderTree, findFolderById, getFolderProperties, listFolders, renameFolder } from '../models/folder.model.js';
import { findUserById } from '../models/user.model.js';
import { FOLDER_STORAGE_BYTES, getUserMediaPath } from '../services/storage.service.js';


const FOLDER_LIMIT = 100;
const MAX_FOLDER_LEVEL = 5;

const validateFolderName = (name: unknown): string | null => {
  const folderName = typeof name === 'string' ? name.trim() : '';

  if (
    !folderName ||
    folderName === '.' ||
    folderName === '..' ||
    folderName.includes('/') ||
    folderName.includes('\\') ||
    folderName.includes('\0') ||
    Buffer.byteLength(folderName, 'utf8') > 255
  ) {
    return null;
  }

  return folderName;
};

const getParentNames = (parentFolderId: string | null, userId: string): string[] | null => {
  const parentNames: string[] = [];
  let currentParentId = parentFolderId;

  while (currentParentId !== null) {
    const parent = findFolderById(currentParentId, userId);

    if (!parent) {
      return null;
    }

    parentNames.unshift(parent.name);
    currentParentId = parent.parentFolderId;
  }

  return parentNames;
};

export const createFolderController = (req: Request, res: Response) => {
  const userId = res.locals.userId;
  const { name, parentFolderId = null } = req.body ?? {};
  const folderName = validateFolderName(name);

  if (folderName === null) {
    return res.status(400).json({ message: 'Enter a valid folder name' });
  }

  if (parentFolderId !== null && (typeof parentFolderId !== 'string' || !parentFolderId.trim())) {
    return res.status(400).json({ message: 'Invalid parent folder ID' });
  }

  let createdPath: string | undefined;

  try {
    const result = db.transaction(() => {
      const user = findUserById(userId);

      if (!user) {
        return { status: 401, body: { message: 'User not found' } };
      }

      const parentNames = getParentNames(parentFolderId, userId);

      if (parentNames === null) {
        return { status: 404, body: { message: 'Parent folder not found' } };
      }

      if (parentNames.length + 1 > MAX_FOLDER_LEVEL) {
        return { status: 409, body: { message: 'Maximum nesting reached' } };
      }

      if (countFoldersByUser(userId) >= FOLDER_LIMIT) {
        return { status: 409, body: { message: 'Folder limit reached' } };
      }

      const folder = { id: randomUUID(), name: folderName, parentFolderId };
      const folderPath = join(getUserMediaPath(user.id, user.name), ...parentNames, folderName);

      createFolder({ ...folder, userId });
      mkdirSync(folderPath);
      createdPath = folderPath;

      return { status: 201, body: { folder } };
    }).immediate();

    return res.status(result.status).json(result.body);
  } catch (error) {
    if (createdPath) {
      try {
        rmdirSync(createdPath);
      } catch (cleanupError) {
        console.error('Folder cleanup failed', cleanupError);
      }
    }

    const code = (error as NodeJS.ErrnoException).code;

    if (code === 'SQLITE_CONSTRAINT_UNIQUE' || code === 'EEXIST') {
      return res.status(409).json({ message: 'Folder already exists here' });
    }

    console.error('Folder creation failed', error);
    return res.status(500).json({ message: 'Could not create folder' });
  }
};

export const renameFolderController = (req: Request, res: Response) => {
  const userId = res.locals.userId;
  const folderId = req.params.folderId;
  const folderName = validateFolderName(req.body?.name);

  if (typeof folderId !== 'string' || !folderId.trim()) {
    return res.status(400).json({ message: 'Invalid folder ID' });
  }

  if (folderName === null) {
    return res.status(400).json({ message: 'Enter a valid folder name' });
  }

  let diskMove: { oldPath: string; newPath: string } | undefined;

  try {
    const result = db.transaction(() => {
      const user = findUserById(userId);

      if (!user) {
        return { status: 401, body: { message: 'User not found' } };
      }

      const folder = findFolderById(folderId, userId);

      if (!folder) {
        return { status: 404, body: { message: 'Folder not found' } };
      }

      if (folder.name === folderName) {
        return { status: 200, body: { folder } };
      }

      const parentNames = getParentNames(folder.parentFolderId, userId);

      if (parentNames === null) {
        return { status: 404, body: { message: 'Parent folder not found' } };
      }

      const parentPath = join(getUserMediaPath(user.id, user.name), ...parentNames);
      const oldPath = join(parentPath, folder.name);
      const newPath = join(parentPath, folderName);

      if (lstatSync(newPath, { throwIfNoEntry: false })) {
        return { status: 409, body: { message: 'Folder already exists here' } };
      }

      renameFolder(folder.id, userId, folderName);
      renameSync(oldPath, newPath);
      diskMove = { oldPath, newPath };

      return { status: 200, body: { folder: { ...folder, name: folderName } } };
    }).immediate();

    return res.status(result.status).json(result.body);
  } catch (error) {
    if (diskMove) {
      try {
        if (lstatSync(diskMove.oldPath, { throwIfNoEntry: false })) {
          throw new Error('Original folder path is occupied');
        }

        renameSync(diskMove.newPath, diskMove.oldPath);
      } catch (rollbackError) {
        console.error('Folder rename rollback failed', rollbackError);
      }
    }

    const code = (error as NodeJS.ErrnoException).code;

    if (code === 'SQLITE_CONSTRAINT_UNIQUE' || code === 'EEXIST' || code === 'ENOTEMPTY') {
      return res.status(409).json({ message: 'Folder already exists here' });
    }

    console.error('Folder rename failed', error);
    return res.status(500).json({ message: 'Could not rename folder' });
  }
};

export const listFoldersController = (req: Request, res: Response) => {
  const userId = res.locals.userId;
  const parentFolderId = req.query.parentFolderId ?? null;

  if (parentFolderId !== null && (typeof parentFolderId !== 'string' || !parentFolderId.trim())) {
    return res.status(400).json({ message: 'Invalid parent folder ID' });
  }

  const parentNames = getParentNames(parentFolderId, userId);

  if (parentNames === null) {
    return res.status(404).json({ message: 'Parent folder not found' });
  }

  return res.json({
    folders: listFolders(userId, parentFolderId),
    folderCount: countFoldersByUser(userId),
    folderLimit: FOLDER_LIMIT,
    currentLevel: parentNames.length,
    maxLevel: MAX_FOLDER_LEVEL,
  });
};

export const deleteFolderController = (req: Request, res: Response) => {
  const userId = res.locals.userId;
  const folderId = req.params.folderId;

  if (typeof folderId !== 'string' || !folderId.trim()) {
    return res.status(400).json({ message: 'Invalid folder ID' });
  }

  let stagedDelete: { originalPath: string; stagedPath: string; stagingDir: string } | undefined;
  let result: { status: number; body: { message: string } };

  try {
    result = db.transaction(() => {
      const user = findUserById(userId);
      const folder = findFolderById(folderId, userId);

      if (!user || !folder) {
        return { status: 404, body: { message: 'Folder not found' } };
      }

      const parentNames = getParentNames(folder.parentFolderId, userId);

      if (parentNames === null) {
        return { status: 404, body: { message: 'Parent folder not found' } };
      }

      const mediaPath = getUserMediaPath(user.id, user.name);
      const originalPath = join(mediaPath, ...parentNames, folder.name);

      if (!lstatSync(originalPath, { throwIfNoEntry: false })?.isDirectory()) {
        return { status: 409, body: { message: 'Folder is missing from storage' } };
      }

      deleteFolderTree(folder.id, userId);

      const stagingDir = mkdtempSync(join(dirname(mediaPath), '.ffc-delete-'));
      const stagedPath = join(stagingDir, 'folder');

      try {
        renameSync(originalPath, stagedPath);
      } catch (error) {
        try {
          rmdirSync(stagingDir);
        } catch (cleanupError) {
          console.error('Empty deletion directory cleanup failed', cleanupError);
        }

        throw error;
      }

      stagedDelete = { originalPath, stagedPath, stagingDir };

      return { status: 200, body: { message: 'Folder deleted' } };
    }).immediate();
  } catch (error) {
    if (stagedDelete) {
      try {
        if (lstatSync(stagedDelete.originalPath, { throwIfNoEntry: false })) {
          throw new Error('Original folder path is occupied');
        }

        renameSync(stagedDelete.stagedPath, stagedDelete.originalPath);
        rmdirSync(stagedDelete.stagingDir);
      } catch (rollbackError) {
        console.error('Folder delete rollback failed', rollbackError);
      }
    }

    console.error('Folder deletion failed', error);
    return res.status(500).json({ message: 'Could not delete folder' });
  }

  if (stagedDelete) {
    try {
      rmSync(stagedDelete.stagingDir, {
        recursive: true,
        force: true,
        maxRetries: 3,
      });
    } catch (error) {
      console.error('Folder removed from My Media but disk cleanup failed', stagedDelete.stagingDir, error);
      return res.status(200).json({
        message: 'Folder removed from My Media',
        warning: 'Disk cleanup failed. Some contents may still be on the server.',
      });
    }
  }

  return res.status(result.status).json(result.body);
};

export const getFolderPropertiesController = (req: Request, res: Response) => {
  const userId = res.locals.userId;
  const folderId = req.params.folderId;

  if (typeof folderId !== 'string' || !folderId.trim()) {
    return res.status(400).json({ message: 'Invalid folder ID' });
  }

  const properties = db.transaction(() => {
    const folder = getFolderProperties(folderId, userId);

    if (!folder) return null;

    const parentNames = getParentNames(folder.parentFolderId, userId);

    if (parentNames === null) return null;

    return {
      name: folder.name,
      location: ['Media', ...parentNames, folder.name],
      createdAt: folder.createdAt,
      subfolderCount: folder.subfolderCount,
      storageUsed: (folder.subfolderCount + 1) * FOLDER_STORAGE_BYTES,
    };
  })();

  if (properties === null) {
    return res.status(404).json({ message: 'Folder not found' });
  }

  return res.json({ properties });
};