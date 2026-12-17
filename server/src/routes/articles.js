import { Router } from 'express';
import { z } from 'zod';
import { query, one } from '../db.js';
import { validate, idParam, notFound, badRequest } from '../utils/http.js';
import { listArticles } from '../services/articleService.js';
import { getOwnedProject } from '../services/access.js';
import { logActivity } from '../utils/activity.js';
import { sanitizeHtml } from '../../../shared/richText.js';
import { assertWithin } from '../services/plans.js';

const r = Router();
const optStr = (max) => z.string().max(max).optional().nullable().transform((v) => (v == null ? null : v));
const schema = z.object({
  project_id: z.coerce.number().int().positive().nullable().optional(),
  category_id: z.coerce.number().int().positive().nullable().optional(),
  headline: z.string().trim().min(1, 'Headline is required').max(500),
  subheadline: optStr(700),
  short_description: optStr(5000),
  content_html: z.string().max(2_000_000).optional().nullable(),
  featured_image_id: z.coerce.number().int().positive().nullable().optional(),
  additional_images: z.array(z.object({
    media_id: z.coerce.number().int().positive(),
    caption: z.string().max(700).optional().default(''),
    credit: z.string().max(255).optional().default(''),
  })).max(30).optional().default([]),
  image_caption: optStr(700),
  image_credit: optStr(255),
  author_name: optStr(190),
  priority: z.coerce.number().int().min(1).max(5).default(3),
  language: z.enum(['auto', 'en', 'kn', 'hi']).default('auto'),
  sort_order: z.coerce.number().int().default(0),
});

async function checkRefs(userId, b) {
  if (b.project_id) await getOwnedProject(userId, b.project_id);
  const mediaIds = [b.featured_image_id, ...(b.additional_images || []).map((a) => a.media_id)].filter(Boolean);
  if (mediaIds.length) {
    const rows = await query('SELECT id FROM media_library WHERE user_id = ? AND id IN (?)', [userId, mediaIds]);
    if (rows.length !== new Set(mediaIds).size) throw badRequest('One or more images do not exist in your media library');
  }
  if (b.category_id && !(await one('SELECT id FROM categories WHERE id = ? AND (user_id = ? OR user_id IS NULL)', [b.category_id, userId]))) throw badRequest('Category does not exist');
}

const values = (b) => [
  b.project_id || null, b.category_id || null, b.headline, b.subheadline, b.short_description,
  sanitizeHtml(b.content_html || ''), b.featured_image_id || null, JSON.stringify(b.additional_images || []),
  b.image_caption, b.image_credit, b.author_name, b.priority, b.language, b.sort_order,
];

r.get('/', async (req, res) => {
  const projectId = req.query.project_id ? Number(req.query.project_id) : null;
  if (projectId) await getOwnedProject(req.user.id, projectId);
  res.json(await listArticles(req.user.id, { projectId }));
});

r.get('/:id', async (req, res) => {
  const [a] = await listArticles(req.user.id, { ids: [idParam(req)] });
  if (!a) throw notFound('Article not found');
  res.json(a);
});

r.post('/', validate(schema), async (req, res) => {
  await assertWithin(req.user, 'max_articles');
  await assertWithin(req.user, 'max_articles_month');
  await checkRefs(req.user.id, req.body);
  const x = await query(
    `INSERT INTO articles (user_id, project_id, category_id, headline, subheadline, short_description, content_html, featured_image_id,
       additional_images, image_caption, image_credit, author_name, priority, language, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [req.user.id, ...values(req.body)],
  );
  await logActivity(req.user.id, 'article.create', 'article', x.insertId, { headline: req.body.headline });
  const [a] = await listArticles(req.user.id, { ids: [x.insertId] });
  res.status(201).json(a);
});

r.put('/:id', validate(schema), async (req, res) => {
  const id = idParam(req);
  if (!(await one('SELECT id FROM articles WHERE id = ? AND user_id = ?', [id, req.user.id]))) throw notFound('Article not found');
  await checkRefs(req.user.id, req.body);
  await query(
    `UPDATE articles SET project_id=?, category_id=?, headline=?, subheadline=?, short_description=?, content_html=?, featured_image_id=?,
       additional_images=?, image_caption=?, image_credit=?, author_name=?, priority=?, language=?, sort_order=? WHERE id=?`,
    [...values(req.body), id],
  );
  await logActivity(req.user.id, 'article.update', 'article', id);
  const [a] = await listArticles(req.user.id, { ids: [id] });
  res.json(a);
});

r.post('/:id/duplicate', async (req, res) => {
  const id = idParam(req);
  const src = await one('SELECT * FROM articles WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!src) throw notFound('Article not found');
  await assertWithin(req.user, 'max_articles');
  await assertWithin(req.user, 'max_articles_month');
  const x = await query(
    `INSERT INTO articles (user_id, project_id, category_id, headline, subheadline, short_description, content_html, featured_image_id,
       additional_images, image_caption, image_credit, author_name, priority, language, sort_order)
     SELECT user_id, project_id, category_id, CONCAT(headline, ' (copy)'), subheadline, short_description, content_html, featured_image_id,
       additional_images, image_caption, image_credit, author_name, priority, language, sort_order FROM articles WHERE id = ?`, [id]);
  const [a] = await listArticles(req.user.id, { ids: [x.insertId] });
  res.status(201).json(a);
});

r.delete('/:id', async (req, res) => {
  const id = idParam(req);
  const x = await query('DELETE FROM articles WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!x.affectedRows) throw notFound('Article not found');
  await logActivity(req.user.id, 'article.delete', 'article', id);
  res.json({ ok: true });
});

export default r;
