import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { config, SHARED_DIR, ROOT } from './config.js';
import { pool } from './db.js';
import { requireAuth, requireRole, requireNewspaper } from './middleware/auth.js';
import { errorHandler } from './utils/http.js';
import { printVersion } from './services/imageService.js';
import { closeBrowser } from './services/renderer.js';
import { syncSystemTemplates } from './services/templateSync.js';

import authRoutes from './routes/auth.js';
import categoryRoutes from './routes/categories.js';
import mediaRoutes from './routes/media.js';
import articleRoutes from './routes/articles.js';
import templateRoutes from './routes/templates.js';
import projectRoutes from './routes/projects.js';
import pageRoutes from './routes/pages.js';
import adRoutes from './routes/ads.js';
import layoutRoutes from './routes/layout.js';
import exportRoutes from './routes/exports.js';
import printRoutes from './routes/print.js';
import activityRoutes from './routes/activity.js';
import superadminRoutes from './routes/superadmin.js';
import { startReminderJob } from './services/reminders.js';
import { activityContext } from './utils/activity.js';

const require = createRequire(import.meta.url);
const fontsDir = path.dirname(path.dirname(require.resolve('@fontsource/noto-serif/package.json')));

for (const d of [config.uploadsDir, config.exportsDir]) fs.mkdirSync(d, { recursive: true });

const app = express();
app.disable('x-powered-by');
// behind the Vite dev proxy or Nginx/Caddy the visitor's IP arrives in X-Forwarded-For
app.set('trust proxy', 'loopback, linklocal, uniquelocal');
app.use(cors({ origin: [config.clientUrl, config.serverUrl], credentials: false }));
app.use(express.json({ limit: '50mb' }));
app.use(activityContext);
if (config.env !== 'test') app.use(morgan('dev', { skip: (req) => req.url.startsWith('/fonts') || req.url.startsWith('/uploads') }));

// ---- static assets: uploads, fonts (for print renderer), shared engine, print renderer ----
app.use('/uploads', express.static(config.uploadsDir, { maxAge: '30d', immutable: true }));
app.use('/fonts', express.static(fontsDir, { maxAge: '30d' }));
app.use('/shared', express.static(SHARED_DIR, { setHeaders: (res) => res.setHeader('Content-Type', 'text/javascript; charset=utf-8') }));
app.use('/print', express.static(config.printDir));
app.get('/media/print/:file', async (req, res, next) => {
  try {
    const v = await printVersion(req.params.file, req.query.w);
    if (!v) return res.status(404).end();
    res.type(v.type).sendFile(v.path);
  } catch (e) { next(e); }
});

// ---- API ----
app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'up' });
  } catch (e) {
    res.status(503).json({ ok: false, db: 'down', error: e.message });
  }
});
app.use('/api/auth', authRoutes);
app.use('/api/print', printRoutes);
app.use('/api/superadmin', requireAuth, requireRole('superadmin'), superadminRoutes);
// newspaper areas: every admin only ever sees their own projects, stories, media, ads and exports
const paper = [requireAuth, requireNewspaper];
app.use('/api/categories', ...paper, categoryRoutes);
app.use('/api/media', ...paper, mediaRoutes);
app.use('/api/articles', ...paper, articleRoutes);
app.use('/api/templates', ...paper, templateRoutes);
app.use('/api/projects', ...paper, projectRoutes);
app.use('/api/advertisements', ...paper, adRoutes);
app.use('/api/activity', ...paper, activityRoutes);
app.use('/api', ...paper, pageRoutes);
app.use('/api', ...paper, layoutRoutes);
app.use('/api', ...paper, exportRoutes);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found' }));

// ---- serve built frontend in production (optional) ----
const clientDist = path.resolve(ROOT, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api|uploads|fonts|shared|print|media).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

const server = app.listen(config.port, (err) => {
  if (err) {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n[server] Port ${config.port} is already in use — another copy of the server is probably still running.`);
      console.error('[server] Close the other terminal (or run: taskkill /F /IM node.exe) and start again, or change PORT in server/.env.\n');
    } else console.error('[server] could not start:', err.message);
    process.exit(1);
  }
  console.log(`E-Paper Designer API listening on http://127.0.0.1:${config.port}`);
  syncSystemTemplates()
    .then((r) => console.log(`[templates] ${r.total} system templates ready${r.added ? ` (${r.added} new)` : ''}`))
    .catch((e) => console.warn('[templates] could not sync system templates:', e.message));
  startReminderJob();
});

const shutdown = async () => {
  await closeBrowser();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
