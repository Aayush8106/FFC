import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import multer from 'multer';
import { findUserById } from '../models/user.model.js';
import { getMediaQuota } from '../services/mediaQuota.service.js';
import { getUserMediaPath } from '../services/storage.service.js';

export const receiveMediaUpload = (req: Request, res: Response, next: NextFunction) => {
  const user = findUserById(res.locals.userId);

  if (!user) {
    return res.status(401).json({ message: 'User not found' });
  }

  const { remainingBytes } = getMediaQuota(user.id);

  if (remainingBytes === 0) {
    return res.status(413).json({ message: 'Not enough storage.' });
  }

  const receiveFile = multer({
    storage: multer.diskStorage({
      destination: (_req, _file, callback) => {
        callback(null, getUserMediaPath(user.id, user.name));
      },
      filename: (_req, _file, callback) => {
        callback(null, `.upload-${randomUUID()}.part`);
      },
    }),
    limits: {
      fileSize: remainingBytes + 1,
      files: 1,
      fields: 1,
    },
  }).single('file');

  receiveFile(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ message: 'Not enough storage.' });
      }

      return res.status(400).json({ message: 'Send one image and an optional folder ID.' });
    }

    if (error) {
      console.error('Could not receive image upload', error);
      return res.status(500).json({ message: 'Could not receive image.' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'Select an image to upload.' });
    }

    if (req.file.size > remainingBytes) {
      try {
        rmSync(req.file.path, { force: true });
      } catch (cleanupError) {
        console.error('Could not remove rejected upload', cleanupError);
      }

      return res.status(413).json({ message: 'Not enough storage.' });
    }

    return next();
  });
};