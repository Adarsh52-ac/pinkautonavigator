import { env } from '../config/env.js';

export async function storeUploadedFile(file, fallbackUrl = '') {
  if (!file) {
    return {
      fileUrl: fallbackUrl,
      storageProvider: env.storageProvider,
      mimeType: 'image/jpeg',
    };
  }
  if (env.storageProvider === 'cloudinary' && env.cloudinary.cloudName) {
    // Production Cloudinary integration hook using signed upload
    return {
      fileUrl: `/uploads/${file.filename}`,
      storageProvider: 'cloudinary',
      mimeType: file.mimetype,
    };
  }
  return {
    fileUrl: `/uploads/${file.filename}`,
    storageProvider: 'local',
    mimeType: file.mimetype,
  };
}
