import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { z } from 'zod';
import { query, one, json } from '../db.js';
import { validate, idParam, notFound, badRequest, HttpError } from '../utils/http.js';
import { getOwnedProject } from '../services/access.js';
import { loadPages } from '../services/pageStore.js';
import { renderPdf, renderPng } from '../services/renderer.js';
import { logActivity } from '../utils/activity.js';
import { config } from '../config.js';
import { assertWithin } from '../services/plans.js';

const r = Router();
const dto = (e) => ({ ...e, page_ids: json(e.page_ids, null), options: json(e.options, {}), download_url: e.status === 'done' ? `/api/exports/${e.id}/download` : null });

r.get('/projects/:id/exports', async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  res.json((await query('SELECT * FROM pdf_exports WHERE project_id = ? ORDER BY id DESC LIMIT 50', [p.id])).map(dto));
});

const schema = z.object({
  format: z.enum(['pdf', 'png']).default('pdf'),
  page_ids: z.array(z.number().int().positive()).optional().nullable(),
  include_bleed: z.boolean().default(false),
  crop_marks: z.boolean().default(false),
  dpi: z.number().int().min(72).max(600).default(300),
});

r.post('/projects/:id/exports', validate(schema), async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  await assertWithin(req.user, 'max_exports_month');
  const pages = await loadPages(query, p.id);
  let pageIds = req.body.page_ids?.length ? req.body.page_ids : null;
  if (pageIds && !pageIds.every((id) => pages.some((pg) => pg.id === id))) throw badRequest('Unknown page id in page_ids');
  if (req.body.format === 'png') pageIds = [pageIds?.[0] || pages[0]?.id];
  const options = { includeBleed: req.body.include_bleed, cropMarks: req.body.crop_marks, dpi: req.body.dpi };
  const x = await query('INSERT INTO pdf_exports (project_id, user_id, format, page_ids, options, status) VALUES (?,?,?,?,?,?)',
    [p.id, req.user.id, req.body.format, pageIds ? JSON.stringify(pageIds) : null, JSON.stringify(options), 'processing']);
  const job = await one('SELECT * FROM pdf_exports WHERE id = ?', [x.insertId]);
  try {
    const out = req.body.format === 'png' ? await renderPng(job, req.body.dpi) : await renderPdf(job);
    await query('UPDATE pdf_exports SET status = ?, file_name = ?, file_size = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?', ['done', out.fileName, out.size, job.id]);
  } catch (e) {
    console.error('[export]', e);
    await query('UPDATE pdf_exports SET status = ?, error = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?', ['failed', String(e.message).slice(0, 2000), job.id]);
    throw new HttpError(500, `Export failed: ${e.message.split('\n')[0]}`);
  }
  await logActivity(req.user.id, `export.${req.body.format}`, 'project', p.id, { exportId: job.id, pages: pageIds?.length || pages.length });
  res.status(201).json(dto(await one('SELECT * FROM pdf_exports WHERE id = ?', [job.id])));
});

r.get('/exports/:id/download', async (req, res) => {
  const e = await one('SELECT e.*, p.name AS project_name FROM pdf_exports e JOIN editor_projects p ON p.id = e.project_id WHERE e.id = ? AND e.user_id = ?', [idParam(req), req.user.id]);
  if (!e || e.status !== 'done') throw notFound('Export not found');
  const file = path.join(config.exportsDir, path.basename(e.file_name));
  if (!fs.existsSync(file)) throw notFound('Export file was removed');
  const safe = String(e.project_name).replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s+/g, '_') || 'epaper';
  res.download(file, `${safe}_${e.id}.${e.format}`);
});

export default r;
