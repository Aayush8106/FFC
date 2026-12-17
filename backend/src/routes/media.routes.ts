import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { getMediaStats , listImages } from '../models/media.model.js';
import { countFoldersByUser , findFolderById } from '../models/folder.model.js';
import { uploadImageController , renameImageController } from '../controllers/media.controller.js';
import { receiveMediaUpload } from '../middleware/mediaUpload.middleware.js';

const router = Router();
const STORAGE_LIMIT = 1024 * 1024 * 1024;

router.get('/stats', requireAuth, (_req, res) => {
  const stats = getMediaStats(res.locals.userId);

  return res.json({
        ...stats,
        totalFolders: countFoldersByUser(res.locals.userId),
        storageLimit: STORAGE_LIMIT,
    });
});

router.post('/upload', requireAuth, receiveMediaUpload, uploadImageController);
router.patch('/:imageId', requireAuth, renameImageController);
router.get('/', requireAuth, (req, res) => {
  const userId = res.locals.userId;
  const folderId = req.query.folderId ?? null;

  if (folderId !== null && (typeof folderId !== 'string' || !folderId.trim())) {
    return res.status(400).json({ message: 'Invalid folder ID.' });
  }

  if (folderId !== null && !findFolderById(folderId, userId)) {
    return res.status(404).json({ message: 'Folder not found.' });
  }

  const images = listImages(userId, folderId).map((image) => ({
    ...image,
    url: `/media/${image.id}`,
  }));

  return res.json({ images });
});

export default router;