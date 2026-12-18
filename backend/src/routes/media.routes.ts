import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { listImages } from '../models/media.model.js';
import { findFolderById } from '../models/folder.model.js';
import { getMediaQuota } from '../services/mediaQuota.service.js';
import { deleteImageController, getImagePropertiesController, renameImageController, uploadImageController } from '../controllers/media.controller.js';
import { receiveMediaUpload } from '../middleware/mediaUpload.middleware.js';

const router = Router();

router.get('/stats', requireAuth, (_req, res) => {
  return res.set('Cache-Control', 'no-store').json(getMediaQuota(res.locals.userId));
});

router.post('/upload', requireAuth, receiveMediaUpload, uploadImageController);
router.patch('/:imageId', requireAuth, renameImageController);
router.delete('/:imageId', requireAuth, deleteImageController);
router.get('/:imageId/properties', requireAuth, getImagePropertiesController);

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

  return res.set('Cache-Control', 'no-store').json({ images });
});

export default router;
