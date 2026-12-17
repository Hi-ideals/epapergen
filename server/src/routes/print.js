import { Router } from 'express';
import { query, one, json } from '../db.js';
import { HttpError } from '../utils/http.js';
import { verifyPrintToken } from '../middleware/auth.js';
import { loadPages } from '../services/pageStore.js';
import { mergeSettings } from '../../../shared/pageSizes.js';
import { articlePageMap } from '../../../shared/elements.js';

const r = Router();

/** Data for the headless print renderer (authorised with a short-lived print token). */
r.get('/data', async (req, res) => {
  const t = verifyPrintToken(String(req.query.token || ''));
  if (!t) throw new HttpError(401, 'Invalid print token');
  const job = await one('SELECT * FROM pdf_exports WHERE id = ? AND user_id = ?', [t.exportId, t.uid]);
  if (!job) throw new HttpError(404, 'Export not found');
  const project = await one('SELECT * FROM editor_projects WHERE id = ?', [job.project_id]);
  const pages = (await loadPages(query, project.id)).map((p, index) => ({ ...p, index }));
  const ids = json(job.page_ids, null);
  res.json({
    project: { id: project.id, name: project.name, settings: mergeSettings(json(project.settings, {})) },
    pages: ids ? pages.filter((p) => ids.includes(p.id)) : pages,
    totalPages: pages.length,
    articlePages: articlePageMap(pages),
    options: json(job.options, {}),
  });
});

export default r;
