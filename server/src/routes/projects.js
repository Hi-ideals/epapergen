import { Router } from 'express';
import { z } from 'zod';
import { query, one, json, transaction } from '../db.js';
import { validate, idParam } from '../utils/http.js';
import { getOwnedProject } from '../services/access.js';
import { loadPages, saveProjectPages } from '../services/pageStore.js';
import { logActivity } from '../utils/activity.js';
import { mergeSettings } from '../../../shared/pageSizes.js';
import { assertWithin } from '../services/plans.js';

const r = Router();
const dto = (p) => ({ ...p, settings: mergeSettings(json(p.settings, {})) });

const settingsSchema = z.record(z.string(), z.any());
const createSchema = z.object({ name: z.string().trim().min(1).max(190), settings: settingsSchema.optional().default({}) });
const updateSchema = z.object({ name: z.string().trim().min(1).max(190).optional(), settings: settingsSchema.optional(), template_id: z.number().int().positive().nullable().optional() });

r.get('/', async (req, res) => {
  const rows = await query(
    `SELECT p.*, (SELECT COUNT(*) FROM newspaper_pages pg WHERE pg.project_id = p.id) AS page_count,
            (SELECT COUNT(*) FROM articles a WHERE a.project_id = p.id) AS article_count
       FROM editor_projects p WHERE p.user_id = ? ORDER BY p.updated_at DESC`, [req.user.id]);
  res.json(rows.map(dto));
});

r.post('/', validate(createSchema), async (req, res) => {
  await assertWithin(req.user, 'max_projects');
  const settings = mergeSettings(req.body.settings);
  const id = await transaction(async (q) => {
    const x = await q('INSERT INTO editor_projects (user_id, name, settings) VALUES (?,?,?)', [req.user.id, req.body.name, JSON.stringify(settings)]);
    await saveProjectPages(q, x.insertId, [{ name: 'Front Page', is_front: true, elements: [], background: { color: '#ffffff', image: null } }]);
    return x.insertId;
  });
  await logActivity(req.user.id, 'project.create', 'project', id, { name: req.body.name });
  res.status(201).json(dto(await one('SELECT * FROM editor_projects WHERE id = ?', [id])));
});

r.get('/:id', async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  const pages = await loadPages(query, p.id);
  res.json({ ...dto(p), pages });
});

r.put('/:id', validate(updateSchema), async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  const settings = req.body.settings ? mergeSettings(req.body.settings) : json(p.settings, {});
  await query('UPDATE editor_projects SET name = ?, settings = ?, template_id = ? WHERE id = ?', [
    req.body.name ?? p.name, JSON.stringify(settings), req.body.template_id === undefined ? p.template_id : req.body.template_id, p.id,
  ]);
  await logActivity(req.user.id, 'project.update', 'project', p.id);
  res.json(dto(await one('SELECT * FROM editor_projects WHERE id = ?', [p.id])));
});

r.post('/:id/duplicate', async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  await assertWithin(req.user, 'max_projects');
  const pages = await loadPages(query, p.id);
  const id = await transaction(async (q) => {
    const x = await q('INSERT INTO editor_projects (user_id, name, settings) VALUES (?,?,?)', [req.user.id, `${p.name} (copy)`, JSON.stringify(json(p.settings, {}))]);
    // copy articles so element article references stay meaningful
    const arts = await q('SELECT * FROM articles WHERE project_id = ?', [p.id]);
    const map = new Map();
    for (const a of arts) {
      const n = await q(
        `INSERT INTO articles (user_id, project_id, category_id, headline, subheadline, short_description, content_html, featured_image_id,
          additional_images, image_caption, image_credit, author_name, priority, language, sort_order)
         SELECT user_id, ?, category_id, headline, subheadline, short_description, content_html, featured_image_id,
          additional_images, image_caption, image_credit, author_name, priority, language, sort_order FROM articles WHERE id = ?`, [x.insertId, a.id]);
      map.set(a.id, n.insertId);
    }
    await q(`INSERT INTO advertisements (user_id, project_id, name, client_name, size_type, width_mm, height_mm, media_id, design, target_page, status)
             SELECT user_id, ?, name, client_name, size_type, width_mm, height_mm, media_id, design, target_page, status FROM advertisements WHERE project_id = ?`, [x.insertId, p.id]);
    await saveProjectPages(q, x.insertId, pages.map((pg) => ({
      ...pg, id: null, elements: pg.elements.map((e) => (e.articleId && map.has(e.articleId) ? { ...e, articleId: map.get(e.articleId) } : e)),
    })));
    return x.insertId;
  });
  await logActivity(req.user.id, 'project.duplicate', 'project', id, { from: p.id });
  res.status(201).json(dto(await one('SELECT * FROM editor_projects WHERE id = ?', [id])));
});

r.delete('/:id', async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  await query('DELETE FROM editor_projects WHERE id = ?', [p.id]);
  await logActivity(req.user.id, 'project.delete', 'project', p.id, { name: p.name });
  res.json({ ok: true });
});

export default r;
