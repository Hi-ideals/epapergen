import multer from 'multer';
import { config } from '../config.js';
import { HttpError } from '../utils/http.js';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/tiff', 'image/avif']);

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 20 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED.has(file.mimetype)) cb(null, true);
    else cb(new HttpError(415, `Unsupported file type: ${file.mimetype}. Use JPG, PNG, WebP, GIF, TIFF or AVIF.`));
  },
});
