import path from 'node:path';
import multer from 'multer';
import { AppError } from '../utils/app-error.js';

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const ALLOWED_CSV_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
  'application/octet-stream',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CSV_BYTES,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mimeOk = !file.mimetype || ALLOWED_CSV_MIME_TYPES.has(file.mimetype.toLowerCase());

    if (ext !== '.csv' || !mimeOk) {
      return cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only .csv files are allowed'));
    }

    return cb(null, true);
  },
});

export const uploadCsv = upload.single('file');
