import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../env';
import { badRequest } from './http';

export const uploadRoot = path.resolve(env.UPLOAD_DIR);
export const resumeDir = path.join(uploadRoot, 'resumes');
export const imageDir = path.join(uploadRoot, 'property-images');
export const reportDir = path.join(uploadRoot, 'reports');
for (const d of [resumeDir, imageDir, reportDir]) fs.mkdirSync(d, { recursive: true });

const RESUME_TYPES: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};
const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

function makeUploader(dir: string, types: Record<string, string>, maxBytes: number, maxFiles: number) {
  return multer({
    storage: multer.diskStorage({
      destination: dir,
      // Random server-side name: never trust the client's file name for paths.
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${types[file.mimetype]}`),
    }),
    limits: { fileSize: maxBytes, files: maxFiles, fields: 20 },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const expected = types[file.mimetype];
      const extOk = expected === ext || (expected === '.jpg' && ext === '.jpeg');
      if (!expected || !extOk) return cb(badRequest(`Unsupported file type. Allowed: ${Object.values(types).join(', ')}`));
      cb(null, true);
    },
  });
}

/** Resumes: PDF/DOC/DOCX, max 5 MB, stored outside any public folder. */
export const resumeUpload = makeUploader(resumeDir, RESUME_TYPES, 5 * 1024 * 1024, 1);
/** Property photos: JPG/PNG/WEBP, max 5 MB each, up to 10 per request. Served at /media/property-images. */
export const imageUpload = makeUploader(imageDir, IMAGE_TYPES, 5 * 1024 * 1024, 10);
