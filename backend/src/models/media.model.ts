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