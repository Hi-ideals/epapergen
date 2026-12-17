import { query, json } from '../db.js';
import { mediaDto } from './imageService.js';

/** Articles with category + resolved featured/additional images, as used by the layout engine. */
export async function listArticles(userId, { projectId = null, ids = null } = {}) {
  const where = ['a.user_id = ?'];
  const params = [userId];
  if (projectId) { where.push('a.project_id = ?'); params.push(projectId); }
  if (ids?.length) { where.push('a.id IN (?)'); params.push(ids); }
  const rows = await query(
    `SELECT a.*, c.name AS category_name, c.slug AS category_slug, c.color AS category_color
       FROM articles a LEFT JOIN categories c ON c.id = a.category_id
      WHERE ${where.join(' AND ')} ORDER BY a.priority, a.sort_order, a.id`, params);
  const mediaIds = new Set();
  for (const r of rows) {
    if (r.featured_image_id) mediaIds.add(r.featured_image_id);
    for (const ai of json(r.additional_images, []) || []) if (ai?.media_id) mediaIds.add(Number(ai.media_id));
  }
  const media = new Map();
  if (mediaIds.size) {
    for (const m of await query('SELECT * FROM media_library WHERE id IN (?)', [[...mediaIds]])) media.set(m.id, mediaDto(m));
  }
  return rows.map((r) => articleDto(r, media));
}

export function articleDto(r, media = new Map()) {
  return {
    id: r.id,
    project_id: r.project_id,
    category_id: r.category_id,
    category_name: r.category_name || null,
    category_slug: r.category_slug || null,
    category_color: r.category_color || null,
    headline: r.headline,
    subheadline: r.subheadline || '',
    short_description: r.short_description || '',
    content_html: r.content_html || '',
    featured_image_id: r.featured_image_id,
    featured_image: r.featured_image_id ? media.get(r.featured_image_id) || null : null,
    additional_images: (json(r.additional_images, []) || [])
      .map((ai) => {
        const m = media.get(Number(ai.media_id));
        return m ? { ...m, media_id: m.id, caption: ai.caption || '', credit: ai.credit || '' } : null;
      })
      .filter(Boolean),
    image_caption: r.image_caption || '',
    image_credit: r.image_credit || '',
    author_name: r.author_name || '',
    priority: r.priority,
    language: r.language,
    sort_order: r.sort_order,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}
