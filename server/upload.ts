import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Request } from 'express';
import { UPLOADS_DIR } from './db.ts';

const MIME_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};
const IMAGES = ['.jpg', '.jpeg', '.png', '.webp'];
const SIGNATURES = ['.jpg', '.jpeg', '.png'];
export const PRIVATE_EXAM_DIR = path.resolve(UPLOADS_DIR, '..', 'exam-documents');
export const PRIVATE_SIGNATURE_DIR = path.join(PRIVATE_EXAM_DIR, 'signatures');

function createUpload(directory: string, extensions: string[], maxMB: number) {
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => {
        try {
          fs.mkdirSync(directory, { recursive: true });
          cb(null, directory);
        } catch (error) { cb(error as Error, directory); }
      },
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${Date.now()}_${crypto.randomBytes(16).toString('hex')}${ext}`);
      },
    }),
    limits: { fileSize: maxMB * 1024 * 1024, files: 10, fields: 150, fieldSize: 1024 * 1024, parts: 160 },
    fileFilter: (_req: Request, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!extensions.includes(ext) || MIME_TYPES[ext] !== file.mimetype.toLowerCase()) {
        cb(new Error('Unsupported file extension or MIME type.'));
        return;
      }
      cb(null, true);
    },
  });
}

// Existing routes retain their original upload interface.
export const upload = createUpload(UPLOADS_DIR, Object.keys(MIME_TYPES), 8);
export const imageUpload = createUpload(UPLOADS_DIR, IMAGES, 4);
export const logoUpload = imageUpload;
// Sensitive assets must be served only by authorized routes.
export const signatureUpload = createUpload(PRIVATE_SIGNATURE_DIR, SIGNATURES, 2);
export const sealUpload = signatureUpload;
export const studentPhotoUpload = createUpload(path.join(PRIVATE_EXAM_DIR, 'photos'), IMAGES, 4);
export const examDocumentUpload = createUpload(PRIVATE_EXAM_DIR, ['.pdf'], 8);

export function getUploadedFileUrl(file?: Express.Multer.File): string {
  if (!file || path.resolve(file.destination) !== path.resolve(UPLOADS_DIR)) return '';
  return `/uploads/${encodeURIComponent(path.basename(file.filename))}`;
}

// Store this relative key in the database, never a public URL.
export function getPrivateExamFileKey(file?: Express.Multer.File): string {
  if (!file) return '';
  const relative = path.relative(PRIVATE_EXAM_DIR, path.resolve(file.path));
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error('Invalid private examination file location.');
  }
  return relative.split(path.sep).join('/');
}

// Call only after verifying the requesting user's document permissions.
export function resolvePrivateExamFile(key: string): string {
  if (!key || path.isAbsolute(key) || key.split(/[\\/]/).some(p => p === '..' || p === '.')) {
    throw new Error('Invalid examination file key.');
  }
  const root = fs.realpathSync(PRIVATE_EXAM_DIR);
  const resolved = fs.realpathSync(path.resolve(root, key));
  if (!resolved.startsWith(root + path.sep) || !fs.statSync(resolved).isFile()) {
    throw new Error('Invalid examination file.');
  }
  return resolved;
}