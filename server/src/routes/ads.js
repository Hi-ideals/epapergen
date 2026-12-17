import { Router } from 'express';
import { z } from 'zod';
import { query, one } from '../db.js';
import { validate, idParam, notFound, badRequest } from '../utils/http.js';
import { getOwnedProject } from '../services/access.js';
import { listAds } from '../services/adService.js';
import { logActivity } from '../utils/activity.js';
import { assertWithin } from '../services/plans.js';

const r = Router();
const schema = z.object({
  project_id: z.coerce.number().int().positive().nullable().optional(),
  name: z.string().trim().min(1).max(190),
  client_name: z.string().max(190).optional().nullable(),
  size_type: z.enum(['full', 'half', 'quarter', 'banner-h', 'banner-v', 'classified', 'custom']),
  width_mm: z.coerce.number().positive().max(2000).nullable().optional(),
  height_mm: z.coerce.number().positive().max(2000).nullable().optional(),
  media_id: z.coerce.number().int().positive().nullable().optional(),
  design: z.object({
    background: z.string().max(40).optional(), textColor: z.string().max(40).optional(), accent: z.string().max(40).optional(),
    title: z.string().max(300).optional(), body: z.string().max(3000).optional(), contact: z.string().max(300).optional(),
    titleFont: z.string().max(40).optional(), bodyFont: z.string().max(40).optional(),
    gradient: z.object({ colors: z.array(z.string().max(40)).min(2).max(4), angle: z.number().min(0).max(360) }).nullable().optional(),
  }).optional().default({}),
  target_page: z.coerce.number().int().min(1).max(400).nullable().optional(),
  status: z.enum(['active', 'inactive']).default('active'),
}).refine((v) => v.size_type !== 'custom' || (v.width_mm && v.height_mm), { message: 'Custom ads need width_mm and height_mm', path: ['width_mm'] });

async function check(userId, b) {
  if (b.project_id) await getOwnedProject(userId, b.project_id);
  if (b.media_id && !(await one('SELECT id FROM media_library WHERE id = ? AND user_id = ?', [b.media_id, userId]))) throw badRequest('Image not found in media library');
}
const vals = (b) => [b.project_id || null, b.name, b.client_name || null, b.size_type, b.width_mm || null, b.height_mm || null, b.media_id || null, JSON.stringify(b.design || {}), b.target_page || null, b.status];

r.get('/', async (req, res) => {
  const projectId = req.query.project_id ? Number(req.query.project_id) : null;
  if (projectId) await getOwnedProject(req.user.id, projectId);
  res.json(await listAds(req.user.id, { projectId }));
});

r.post('/', validate(schema), async (req, res) => {
  await assertWithin(req.user, 'max_ads');
  await check(req.user.id, req.body);
  const x = await query('INSERT INTO advertisements (user_id, project_id, name, client_name, size_type, width_mm, height_mm, media_id, design, target_page, status) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [req.user.id, ...vals(req.body)]);
  await logActivity(req.user.id, 'ad.create', 'advertisement', x.insertId, { name: req.body.name });
  res.status(201).json((await listAds(req.user.id, { ids: [x.insertId] }))[0]);
});

r.put('/:id', validate(schema), async (req, res) => {
  const id = idParam(req);
  if (!(await one('SELECT id FROM advertisements WHERE id = ? AND user_id = ?', [id, req.user.id]))) throw notFound('Advertisement not found');
  await check(req.user.id, req.body);
  await query('UPDATE advertisements SET project_id=?, name=?, client_name=?, size_type=?, width_mm=?, height_mm=?, media_id=?, design=?, target_page=?, status=? WHERE id=?', [...vals(req.body), id]);
  await logActivity(req.user.id, 'ad.update', 'advertisement', id);
  res.json((await listAds(req.user.id, { ids: [id] }))[0]);
});

r.delete('/:id', async (req, res) => {
  const id = idParam(req);
  const x = await query('DELETE FROM advertisements WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!x.affectedRows) throw notFound('Advertisement not found');
  await logActivity(req.user.id, 'ad.delete', 'advertisement', id);
  res.json({ ok: true });
});

export default r;
