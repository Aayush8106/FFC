import { countFoldersByUser } from '../models/folder.model.js';
import { getMediaStats } from '../models/media.model.js';
import { FOLDER_STORAGE_BYTES } from './storage.service.js';

const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;

export const getMediaQuota = (userId: string) => {
  const stats = getMediaStats(userId);
  const folderCount = countFoldersByUser(userId);
  const storageUsed = stats.storageUsed + folderCount * FOLDER_STORAGE_BYTES;

  return {
    ...stats,
    totalFolders: folderCount,
    storageUsed,
    storageLimit: STORAGE_LIMIT_BYTES,
    remainingBytes: Math.max(0, STORAGE_LIMIT_BYTES - storageUsed),
  };
};
