import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { getMediaStats } from '../models/media.model.js';
import { countFoldersByUser } from '../models/folder.model.js';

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

export default router;