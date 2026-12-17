import { Router } from 'express';
import { query, one } from '../db.js';
import { idParam, notFound, badRequest } from '../utils/http.js';
import { upload } from '../middleware/upload.js';
import { storeImage, mediaDto, deleteImageFiles } from '../services/imageService.js';
import { logActivity } from '../utils/activity.js';
import { assertWithin } from '../services/plans.js';

const r = Router();
const KINDS = ['photo', 'ad', 'background', 'other'];

r.get('/', async (req, res) => {
  const kind = KINDS.includes(req.query.kind) ? req.query.kind : null;
  const search = String(req.query.q || '').trim();
  const where = ['user_id = ?'];
  const params = [req.user.id];
  if (kind) { where.push('kind = ?'); params.push(kind); }
  if (search) { where.push('original_name LIKE ?'); params.push(`%${search}%`); }
  const rows = await query(`SELECT * FROM media_library WHERE ${where.join(' AND ')} ORDER BY created_at DESC, id DESC LIMIT 500`, params);
  res.json(rows.map(mediaDto));
});

r.post('/', upload.array('files', 20), async (req, res) => {
  if (!req.files?.length) throw badRequest('No files uploaded (field name: files)');
  await assertWithin(req.user, 'max_media_mb', req.files.reduce((s, f) => s + f.size, 0) / 1048576);
  const kind = KINDS.includes(req.body.kind) ? req.body.kind : 'photo';
  const out = [];
  for (const f of req.files) out.push(await storeImage(f.buffer, f.originalname, req.user.id, kind));
  await logActivity(req.user.id, 'media.upload', 'media', out[0]?.id, { count: out.length });
  res.status(201).json(out);
});

r.delete('/:id', async (req, res) => {
  const id = idParam(req);
  const row = await one('SELECT * FROM media_library WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!row) throw notFound('Image not found');
  await query('DELETE FROM media_library WHERE id = ?', [id]);
  await deleteImageFiles(row);
  await logActivity(req.user.id, 'media.delete', 'media', id);
  res.json({ ok: true });
});

export default r;
