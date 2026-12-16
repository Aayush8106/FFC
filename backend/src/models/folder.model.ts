import db from '../config/database.js';

type CreateFolderInput = {
  id: string;
  userId: string;
  parentFolderId: string | null;
  name: string;
};

type FolderRecord = {
  id: string;
  parentFolderId: string | null;
  name: string;
};

type FolderPropertiesRecord = FolderRecord & {
  createdAt: number;
  subfolderCount: number;
  mediaBytes: number;
};

const FOLDER_TREE_QUERY = `
  WITH RECURSIVE folder_tree(id) AS (
    SELECT id
    FROM folders
    WHERE id = @folderId AND user_id = @userId

    UNION

    SELECT child.id
    FROM folders AS child
    JOIN folder_tree AS parent ON child.parent_folder_id = parent.id
    WHERE child.user_id = @userId
  )
`;

export const createFolder = (folder: CreateFolderInput): void => {
  db.prepare(`
    INSERT INTO folders (id, user_id, parent_folder_id, name)
    VALUES (?, ?, ?, ?)
  `).run(folder.id, folder.userId, folder.parentFolderId, folder.name);
};

export const findFolderById = (folderId: string, userId: string): FolderRecord | undefined => {
  return db.prepare(`
    SELECT id, parent_folder_id AS parentFolderId, name
    FROM folders
    WHERE id = ? AND user_id = ?
  `).get(folderId, userId) as FolderRecord | undefined;
};

export const listFolders = (userId: string, parentFolderId: string | null): FolderRecord[] => {
  return db.prepare(`
    SELECT id, parent_folder_id AS parentFolderId, name
    FROM folders
    WHERE user_id = ? AND parent_folder_id IS ?
    ORDER BY name COLLATE NOCASE, id
  `).all(userId, parentFolderId) as FolderRecord[];
};

export const countFoldersByUser = (userId: string): number => {
  const result = db.prepare(`
    SELECT COUNT(*) AS count
    FROM folders
    WHERE user_id = ?
  `).get(userId) as { count: number };

  return result.count;
};

export const renameFolder = (folderId: string, userId: string, name: string): void => {
  db.prepare(`
    UPDATE folders
    SET name = ?
    WHERE id = ? AND user_id = ?
  `).run(name, folderId, userId);
};

export const deleteFolderTree = (folderId: string, userId: string): number => {
  return db.prepare(`
    ${FOLDER_TREE_QUERY}
    DELETE FROM folders
    WHERE user_id = @userId AND id IN (SELECT id FROM folder_tree)
  `).run({ folderId, userId }).changes;
};

export const getFolderProperties = (folderId: string, userId: string): FolderPropertiesRecord | undefined => {
  return db.prepare(`
    ${FOLDER_TREE_QUERY}
    SELECT
      id,
      name,
      parent_folder_id AS parentFolderId,
      created_at AS createdAt,
      (SELECT COUNT(*) - 1 FROM folder_tree) AS subfolderCount,
      (
        SELECT COALESCE(SUM(size_bytes), 0)
        FROM media
        WHERE user_id = @userId
          AND folder_id IN (SELECT id FROM folder_tree)
      ) AS mediaBytes
    FROM folders
    WHERE id = @folderId AND user_id = @userId
  `).get({ folderId, userId }) as FolderPropertiesRecord | undefined;
};

export const getParentNames = (parentFolderId: string | null, userId: string): string[] | null => {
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