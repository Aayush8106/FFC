import { fileTypeFromFile } from 'file-type';

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export async function detectAllowedImage(filePath: string) {
  const detected = await fileTypeFromFile(filePath);

  if (!detected || !ALLOWED_IMAGE_TYPES.has(detected.mime)) {
    return null;
  }

  return detected;
}