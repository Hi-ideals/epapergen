import { Router } from 'express';
import { z } from 'zod';
import { query, one, json } from '../db.js';
import { validate, idParam, notFound, forbidden } from '../utils/http.js';
import { logActivity } from '../utils/activity.js';

const r = Router();
const dto = (t) => ({ ...t, is_system: !!t.is_system, config: json(t.config, {}) });

const slotSchema = z.object({
  x0: z.number().min(0).max(1), x1: z.number().min(0).max(1), y0: z.number().min(0).max(1), y1: z.number().min(0).max(1),
  role: z.string().max(30).default('story'),
});
const schema = z.object({
  name: z.string().trim().min(1).max(190),
  description: z.string().max(500).optional().default(''),
  category: z.string().max(60).optional().default('custom'),
  config: z.object({
    mode: z.enum(['news', 'gallery', 'ads']).default('news'),
    columns: z.number().int().min(1).max(12).optional(),
    front: z.boolean().optional(),
    categories: z.array(z.string().max(120)).optional(),
    imagePolicy: z.enum(['normal', 'small']).optional(),
    style: z.record(z.string(), z.any()).optional().default({}),
    slots: z.array(slotSchema).max(40).optional().default([]),
    decorations: z.array(z.record(z.string(), z.any())).max(300).optional().default([]),
    settings: z.record(z.string(), z.any()).optional(),
  }),
});

r.get('/', async (req, res) => {
  const rows = await query('SELECT * FROM newspaper_templates WHERE is_system = 1 OR user_id = ? ORDER BY is_system DESC, id', [req.user.id]);
  res.json(rows.map(dto));
});

r.get('/:id', async (req, res) => {
  const t = await one('SELECT * FROM newspaper_templates WHERE id = ? AND (is_system = 1 OR user_id = ?)', [idParam(req), req.user.id]);
  if (!t) throw notFound('Template not found');
  res.json(dto(t));
});

r.post('/', validate(schema), async (req, res) => {
  const slug = `custom-${Date.now().toString(36)}`;
  const x = await query(
    'INSERT INTO newspaper_templates (user_id, slug, name, description, category, is_system, config) VALUES (?,?,?,?,?,0,?)',
    [req.user.id, slug, req.body.name, req.body.description, req.body.category, JSON.stringify(req.body.config)],
  );
  await logActivity(req.user.id, 'template.create', 'template', x.insertId, { name: req.body.name });
  res.status(201).json(dto(await one('SELECT * FROM newspaper_templates WHERE id = ?', [x.insertId])));
});

r.put('/:id', validate(schema), async (req, res) => {
  const id = idParam(req);
  const t = await one('SELECT * FROM newspaper_templates WHERE id = ?', [id]);
  if (!t) throw notFound('Template not found');
  if (t.is_system || t.user_id !== req.user.id) throw forbidden('System templates cannot be modified. Save a copy instead.');
  await query('UPDATE newspaper_templates SET name=?, description=?, category=?, config=? WHERE id=?',
    [req.body.name, req.body.description, req.body.category, JSON.stringify(req.body.config), id]);
  res.json(dto(await one('SELECT * FROM newspaper_templates WHERE id = ?', [id])));
});

r.delete('/:id', async (req, res) => {
  const id = idParam(req);
  const t = await one('SELECT * FROM newspaper_templates WHERE id = ?', [id]);
  if (!t) throw notFound('Template not found');
  if (t.is_system || t.user_id !== req.user.id) throw forbidden('System templates cannot be deleted');
  await query('DELETE FROM newspaper_templates WHERE id = ?', [id]);
  await logActivity(req.user.id, 'template.delete', 'template', id);
  res.json({ ok: true });
});

export default r;
