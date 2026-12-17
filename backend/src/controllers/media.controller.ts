import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { renameSync, rmSync } from 'node:fs';
import { join , extname } from 'node:path';
import db from '../config/database.js';
import { getParentNames } from '../models/folder.model.js';
import { createImage, findImageById, imageNameExists, renameImage } from '../models/media.model.js';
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
    const image = findImageById(imageId);

    if (!image || image.userId !== userId) {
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