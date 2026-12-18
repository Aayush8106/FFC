import db from '../config/database.js';

type MediaStats = {
  totalFiles: number;
  storageUsed: number;
  imageCount: number;
  videoCount: number;
};

export const getMediaStats = (userId: string): MediaStats => {
  return db.prepare(`
    SELECT
      COUNT(*) AS totalFiles,
      COALESCE(SUM(size_bytes), 0) AS storageUsed,
      COUNT(CASE WHEN media_type = 'image' THEN 1 END) AS imageCount,
      COUNT(CASE WHEN media_type = 'video' THEN 1 END) AS videoCount
    FROM media
    WHERE user_id = ?
  `).get(userId) as MediaStats;
};

type CreateImageInput = {
  id: string;
  userId: string;
  folderId: string | null;
  originalName: string;
  storedName: string;
  mimeType: string;
  sizeBytes: number;
};

export const createImage = (image: CreateImageInput): void => {
  db.prepare(`
    INSERT INTO media (
      id, user_id, folder_id, original_name,
      stored_name, media_type, mime_type, size_bytes
    )
    VALUES (?, ?, ?, ?, ?, 'image', ?, ?)
  `).run(
    image.id,
    image.userId,
    image.folderId,
    image.originalName,
    image.storedName,
    image.mimeType,
    image.sizeBytes,
  );
};

type StoredImage = {
  id: string;
  userId: string;
  folderId: string | null;
  storedName: string;
  mimeType: string;
};

export const findImageById = (imageId: string): StoredImage | undefined => {
  return db.prepare(`
    SELECT
      id,
      user_id AS userId,
      folder_id AS folderId,
      stored_name AS storedName,
      mime_type AS mimeType
    FROM media
    WHERE id = ? AND media_type = 'image'
  `).get(imageId) as StoredImage | undefined;
};

type ListedImage = {
  id: string;
  name: string;
  sizeBytes: number;
};

export const listImages = (userId: string, folderId: string | null): ListedImage[] => {
  return db.prepare(`
    SELECT id, original_name AS name, size_bytes AS sizeBytes
    FROM media
    WHERE user_id = ? AND folder_id IS ? AND media_type = 'image'
    ORDER BY original_name COLLATE NOCASE, id
  `).all(userId, folderId) as ListedImage[];
};

export const imageNameExists = (userId: string, folderId: string | null, name: string, imageId: string): boolean => {
  const match = db.prepare(`
    SELECT 1
    FROM media
    WHERE user_id = ?
      AND folder_id IS ?
      AND media_type = 'image'
      AND original_name = ? COLLATE NOCASE
      AND id <> ?
    LIMIT 1
  `).get(userId, folderId, name, imageId);

  return Boolean(match);
};

export const renameImage = (imageId: string, userId: string, name: string): void => {
  db.prepare(`
    UPDATE media
    SET original_name = ?
    WHERE id = ? AND user_id = ? AND media_type = 'image'
  `).run(name, imageId, userId);
};

type OwnedImage = StoredImage & {
  name: string;
  sizeBytes: number;
  createdAt: number;
};

export const findOwnedImage = (imageId: string, userId: string): OwnedImage | undefined => {
  return db.prepare(`
    SELECT id, user_id AS userId, folder_id AS folderId, stored_name AS storedName,
           original_name AS name, mime_type AS mimeType, size_bytes AS sizeBytes,
           created_at AS createdAt
    FROM media
    WHERE id = ? AND user_id = ? AND media_type = 'image'
  `).get(imageId, userId) as OwnedImage | undefined;
};

export const deleteImage = (imageId: string, userId: string): number => {
  return db.prepare(`
    DELETE FROM media
    WHERE id = ? AND user_id = ? AND media_type = 'image'
  `).run(imageId, userId).changes;
};
