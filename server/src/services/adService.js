import { query, json } from '../db.js';
import { mediaUrl } from './imageService.js';

export async function listAds(userId, { projectId = null, ids = null } = {}) {
  const where = ['a.user_id = ?'];
  const params = [userId];
  if (projectId) { where.push('a.project_id = ?'); params.push(projectId); }
  if (ids?.length) { where.push('a.id IN (?)'); params.push(ids); }
  const rows = await query(
    `SELECT a.*, m.web_name, m.file_name, m.width AS image_width, m.height AS image_height
       FROM advertisements a LEFT JOIN media_library m ON m.id = a.media_id
      WHERE ${where.join(' AND ')} ORDER BY a.id`, params);
  return rows.map((a) => ({
    id: a.id, project_id: a.project_id, name: a.name, client_name: a.client_name, size_type: a.size_type,
    width_mm: a.width_mm, height_mm: a.height_mm, media_id: a.media_id, design: json(a.design, {}) || {},
    target_page: a.target_page, status: a.status,
    image_url: a.web_name ? mediaUrl(a.web_name) : '', image_original_url: a.file_name ? mediaUrl(a.file_name) : '',
    image_width: a.image_width || 0, image_height: a.image_height || 0,
    created_at: a.created_at, updated_at: a.updated_at,
  }));
}
