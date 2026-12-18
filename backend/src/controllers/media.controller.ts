import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { lstatSync, renameSync, rmSync, unlinkSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import db from '../config/database.js';
import { getParentNames } from '../models/folder.model.js';
import { createImage, deleteImage, findImageById, findOwnedImage, imageNameExists, renameImage } from '../models/media.model.js';
import { findUserById } from '../models/user.model.js';
import { detectAllowedImage } from '../services/imageType.service.js';
import { getMediaQuota } from '../services/mediaQuota.service.js';
import { getUserMediaPath } from '../services/storage.service.js';

function removeUploadFile(filePath: string) {
  try {
    rmSync(filePath, { force: true });
  } catch (error) {
    console.error('Could not clean up upload file', filePath, error);
  }
}

export const uploadImageController = async (req: Request, res: Response) => {
  const file = req.file;

  if (!file) {
    return res.status(400).json({ message: 'Select an image to upload.' });
  }

  const userId = res.locals.userId;
  const folderId = req.body?.folderId ?? null;
  let finalPath: string | undefined;
  let committed = false;

  try {
    if (folderId !== null && (typeof folderId !== 'string' || !folderId.trim())) {
      return res.status(400).json({ message: 'Invalid folder ID.' });
    }

    const detected = await detectAllowedImage(file.path).catch((error: unknown) => {
      if (error instanceof Error && error.name === 'EndOfStreamError') {
        return null;
      }

      throw error;
    });

    if (!detected) {
      return res.status(415).json({ message: 'Only JPEG, PNG and WebP images are allowed.' });
    }

    const result = db.transaction(() => {
      const user = findUserById(userId);

      if (!user) {
        return { status: 401, body: { message: 'User not found.' } };
      }

      const parentNames = getParentNames(folderId, userId);

      if (parentNames === null) {
        return { status: 404, body: { message: 'Folder not found.' } };
      }

      if (file.size > getMediaQuota(userId).remainingBytes) {
        return { status: 413, body: { message: 'Not enough storage.' } };
      }

      const id = randomUUID();
      const storedName = `${id}.${detected.ext}`;
      const destination = join(getUserMediaPath(user.id, user.name), ...parentNames, storedName);

      createImage({
        id,
        userId,
        folderId,
        originalName: file.originalname,
        storedName,
        mimeType: detected.mime,
        sizeBytes: file.size,
      });

      renameSync(file.path, destination);
      finalPath = destination;

      return {
        status: 201,
        body: {
          success: true,
          image: {
            id,
            name: file.originalname,
            folderId,
            sizeBytes: file.size,
            url: `/media/${id}`,
          },
        },
      };
    }).immediate();

    committed = true;
    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error('Image upload failed', error);
    return res.status(500).json({ message: 'Could not save image.' });
  } finally {
    if (!committed && finalPath) {
      removeUploadFile(finalPath);
    }

    removeUploadFile(file.path);
  }
};

export const serveImageController = (req: Request, res: Response) => {
  const imageId = req.params.imageId;

  if (typeof imageId !== 'string') {
    return res.status(400).json({ message: 'Invalid image ID.' });
  }

  const image = findImageById(imageId);

  if (!image) {
    return res.status(404).json({ message: 'Image not found.' });
  }

  const user = findUserById(image.userId);
  const parentNames = getParentNames(image.folderId, image.userId);

  if (!user || parentNames === null) {
    return res.status(404).json({ message: 'Image not found.' });
  }

  const imagePath = join(
    getUserMediaPath(user.id, user.name),
    ...parentNames,
    image.storedName,
  );

  return res.sendFile(imagePath, {
    headers: {
      'Content-Type': image.mimeType,
      'Cache-Control': 'no-cache, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
    },
  });
};

export const renameImageController = (req: Request, res: Response) => {
  const userId = res.locals.userId;
  const imageId = req.params.imageId;
  const enteredName = req.body?.name;
  const name = typeof enteredName === 'string' ? enteredName.trim() : '';

  if (typeof imageId !== 'string' || !imageId.trim()) {
    return res.status(400).json({ message: 'Invalid image ID.' });
  }

  if (!name || name === '.' || name === '..' || /[/\\\x00-\x1f\x7f]/.test(name)) {
    return res.status(400).json({ message: 'Enter a valid image name.' });
  }

  const result = db.transaction(() => {
    const image = findOwnedImage(imageId, userId);

    if (!image) {
      return { status: 404, body: { message: 'Image not found.' } };
    }

    const extension = extname(image.storedName);
    const newName = `${name}${extension}`;

    if (Buffer.byteLength(newName, 'utf8') > 255) {
      return { status: 400, body: { message: 'Image name is too long.' } };
    }

    if (imageNameExists(userId, image.folderId, newName, image.id)) {
      return {
        status: 409,
        body: { message: 'An image with this name already exists in this folder.' },
      };
    }

    renameImage(image.id, userId, newName);

    return {
      status: 200,
      body: {
        success: true,
        image: {
          id: image.id,
          name: newName,
          url: `/media/${image.id}`,
        },
      },
    };
  }).immediate();

  return res.status(result.status).json(result.body);
};

export const getImagePropertiesController = (req: Request, res: Response) => {
  const userId = res.locals.userId;
  const imageId = req.params.imageId;

  if (typeof imageId !== 'string' || !imageId.trim()) {
    return res.status(400).json({ message: 'Invalid image ID.' });
  }

  const properties = db.transaction(() => {
    const image = findOwnedImage(imageId, userId);
    if (!image) return null;

    const parents = getParentNames(image.folderId, userId);
    if (parents === null) return null;

    return {
      name: image.name,
      mimeType: image.mimeType,
      sizeBytes: image.sizeBytes,
      location: ['Media', ...parents],
      createdAt: image.createdAt,
    };
  })();

  if (!properties) {
    return res.status(404).json({ message: 'Image not found.' });
  }

  return res.set('Cache-Control', 'no-store').json({ properties });
};

// Only walk literal directories inside this user's media folder. Never follow
// a symlink to another location or use the editable display name as a path.
function getDeletableImagePath(mediaPath: string, parents: string[], storedName: string) {
  const safePart = (part: string) => part && part !== '.' && part !== '..' && !/[/\\\0]/.test(part);
  if (!safePart(storedName) || !parents.every(safePart)) return null;

  let directory = mediaPath;
  if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) return null;
  for (const parent of parents) {
    directory = join(directory, parent);
    if (!lstatSync(directory, { throwIfNoEntry: false })?.isDirectory()) return null;
  }

  const path = join(directory, storedName);
  return lstatSync(path, { throwIfNoEntry: false })?.isFile() ? path : null;
}

export const deleteImageController = (req: Request, res: Response) => {
  const userId = res.locals.userId;
  const imageId = req.params.imageId;

  if (typeof imageId !== 'string' || !imageId.trim()) {
    return res.status(400).json({ message: 'Invalid image ID.' });
  }

  let staged: { originalPath: string; stagedPath: string } | undefined;
  let result: { status: number; message: string };

  try {
    result = db.transaction(() => {
      const image = findOwnedImage(imageId, userId);
      const user = findUserById(userId);
      if (!user || !image) return { status: 404, message: 'Image not found.' };

      const parents = getParentNames(image.folderId, userId);
      if (parents === null) return { status: 404, message: 'Image not found.' };

      const mediaPath = getUserMediaPath(user.id, user.name);
      const originalPath = getDeletableImagePath(mediaPath, parents, image.storedName);
      if (!originalPath) {
        return { status: 409, message: 'Image unavailable on disk. Check storage and try again.' };
      }

      // Move the file out of the media tree before committing the SQL delete.
      // A failed DELETE or COMMIT can then be undone without losing the file.
      const stagedPath = join(dirname(mediaPath), `.ffc-delete-${randomUUID()}`);
      renameSync(originalPath, stagedPath);
      staged = { originalPath, stagedPath };

      if (deleteImage(image.id, userId) !== 1) {
        throw new Error('Expected to delete exactly one image.');
      }

      return { status: 200, message: 'Image deleted.' };
    }).immediate();
  } catch (error) {
    if (staged) {
      try {
        if (lstatSync(staged.originalPath, { throwIfNoEntry: false })) {
          throw new Error('Original file path is occupied.');
        }
        renameSync(staged.stagedPath, staged.originalPath);
      } catch (restoreError) {
        console.error('Image restore failed', staged, restoreError);
        return res.status(500).json({ message: 'Could not restore the image. Contact the server administrator.' });
      }
    }
    console.error('Image deletion failed', error);
    return res.status(500).json({ message: 'Could not delete image. Try again.' });
  }

  if (!staged) {
    return res.status(result.status).json({ success: false, message: result.message });
  }

  try {
    unlinkSync(staged.stagedPath);
  } catch (error) {
    console.error('Image cleanup failed', staged.stagedPath, error);
    return res.json({
      success: true,
      message: 'Image removed from My Media.',
      warning: 'The public link is disabled, but the file could not be removed from disk.',
    });
  }

  return res.json({ success: true, message: result.message });
};
