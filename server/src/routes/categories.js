import { Router } from 'express';
import { z } from 'zod';
import { query, one } from '../db.js';
import { validate, idParam, notFound } from '../utils/http.js';

const r = Router();
const schema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/, 'slug may contain a-z, 0-9 and -').max(120).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/).optional(),
  sort_order: z.coerce.number().int().optional(),
});
const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 100) || `cat-${Date.now()}`;

/**
 * Each newspaper has its own categories. The first time, the platform defaults (user_id NULL)
 * are copied for it and its stories are pointed at the copies.
 */
export async function ensureCategories(userId) {
  const own = await one('SELECT COUNT(*) n FROM categories WHERE user_id = ?', [userId]);
  if (Number(own.n) > 0) return;
  const defaults = await query('SELECT * FROM categories WHERE user_id IS NULL ORDER BY sort_order, id');
  for (const c of defaults) {
    const x = await query('INSERT IGNORE INTO categories (user_id, name, slug, color, sort_order) VALUES (?,?,?,?,?)', [userId, c.name, c.slug, c.color, c.sort_order]);
    if (x.insertId) await query('UPDATE articles SET category_id = ? WHERE user_id = ? AND category_id = ?', [x.insertId, userId, c.id]);
  }
}

r.get('/', async (req, res) => {
  await ensureCategories(req.user.id);
  res.json(await query('SELECT * FROM categories WHERE user_id = ? ORDER BY sort_order, name', [req.user.id]));
});

r.post('/', validate(schema), async (req, res) => {
  const { name, color = '#b91c1c', sort_order = 0 } = req.body;
  const slug = req.body.slug || slugify(name);
  await ensureCategories(req.user.id);
  const x = await query('INSERT INTO categories (user_id, name, slug, color, sort_order) VALUES (?,?,?,?,?)', [req.user.id, name, slug, color, sort_order]);
  res.status(201).json(await one('SELECT * FROM categories WHERE id = ?', [x.insertId]));
});

r.put('/:id', validate(schema.partial()), async (req, res) => {
  const id = idParam(req);
  const cur = await one('SELECT * FROM categories WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!cur) throw notFound('Category not found');
  const n = { ...cur, ...req.body };
  await query('UPDATE categories SET name=?, slug=?, color=?, sort_order=? WHERE id=?', [n.name, n.slug, n.color, n.sort_order, id]);
  res.json(await one('SELECT * FROM categories WHERE id = ?', [id]));
});

r.delete('/:id', async (req, res) => {
  const id = idParam(req);
  const x = await query('DELETE FROM categories WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!x.affectedRows) throw notFound('Category not found');
  res.json({ ok: true });
});

export default r;
