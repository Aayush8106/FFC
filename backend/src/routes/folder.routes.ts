import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { createFolderController, deleteFolderController, getFolderPropertiesController, listFoldersController, renameFolderController } from '../controllers/folder.controller.js';

const router = Router();

router.get('/', requireAuth, listFoldersController);
router.post('/', requireAuth, createFolderController);
router.patch('/:folderId', requireAuth, renameFolderController);
router.delete('/:folderId', requireAuth, deleteFolderController);
router.get('/:folderId/properties', requireAuth, getFolderPropertiesController);

export default router;