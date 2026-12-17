import { Router } from 'express';
import { query, json } from '../db.js';
import { getOwnedProject } from '../services/access.js';

const r = Router();

r.get('/', async (req, res) => {
  const limit = Math.min(500, Math.max(1, Number(req.query.limit) || 100));
  const params = [req.user.id];
  let extra = '';
  if (req.query.project_id) {
    const p = await getOwnedProject(req.user.id, Number(req.query.project_id));
    extra = " AND entity_type = 'project' AND entity_id = ?";
    params.push(p.id);
  }
  const rows = await query(`SELECT * FROM activity_logs WHERE user_id = ?${extra} ORDER BY id DESC LIMIT ${limit}`, params);
  res.json(rows.map((r2) => ({ ...r2, details: json(r2.details, null) })));
});

export default r;
