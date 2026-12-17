import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const SHARED_DIR = path.resolve(ROOT, '..', 'shared');

const port = Number(process.env.PORT || 5000);

export const config = {
  port,
  env: process.env.NODE_ENV || 'development',
  serverUrl: (process.env.SERVER_URL || `http://127.0.0.1:${port}`).replace(/\/$/, ''),
  // the headless print renderer always talks to this process directly (independent of SERVER_URL)
  internalUrl: `http://127.0.0.1:${port}`,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'epaper_designer',
  },
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 25),
  uploadsDir: path.join(ROOT, 'uploads'),
  exportsDir: path.join(ROOT, 'exports'),
  printDir: path.join(ROOT, 'print'),
  puppeteerExecutable: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
};

if (config.env === 'production' && config.jwtSecret.startsWith('dev-insecure')) {
  console.warn('[config] JWT_SECRET is not set. Set a strong secret in .env before deploying.');
}
