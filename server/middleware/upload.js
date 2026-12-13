import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { stripImageMetadata } from '../utils/imageStripper.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB

export const evidenceUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedMimes.includes(file.mimetype)) {
      const err = new Error('Only JPEG or PNG images are accepted.');
      err.status = 400;
      return cb(err);
    }
    return cb(null, true);
  }
});

export async function processAndSaveEvidence(file) {
  if (!file || !file.buffer) return null;

  const stripped = stripImageMetadata(file.buffer);
  if (!stripped) {
    const err = new Error('Uploaded file failed image validation. Please upload a valid JPEG or PNG image.');
    err.status = 400;
    throw err;
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${stripped.extension}`;
  const destination = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(destination, stripped.buffer);

  return `/api/evidence/${filename}`;
}

export async function deleteEvidenceFile(evidenceUrl) {
  if (!evidenceUrl || typeof evidenceUrl !== 'string') return;
  if (!evidenceUrl.startsWith('/api/evidence/')) return;
  const filename = path.basename(evidenceUrl);
  if (!/^[0-9a-f-]+\.(jpg|png)$/i.test(filename)) return;
  const filePath = path.join(UPLOADS_DIR, filename);
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore missing file on cleanup
  }
}
