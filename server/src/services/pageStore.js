import { json } from '../db.js';
import { badRequest } from '../utils/http.js';

const TYPES = new Set(['text', 'image', 'shape', 'ad']);
const MAX_ELEMENTS = 4000;

export function sanitizeElements(elements) {
  if (!Array.isArray(elements)) throw badRequest('elements must be an array');
  if (elements.length > MAX_ELEMENTS) throw badRequest(`A page can hold at most ${MAX_ELEMENTS} elements`);
  const seen = new Set();
  return elements.map((el, i) => {
    if (!el || typeof el !== 'object') throw badRequest(`Element ${i} is invalid`);
    if (!TYPES.has(el.type)) throw badRequest(`Element ${i} has unsupported type "${el.type}"`);
    let id = String(el.id || '').slice(0, 64);
    if (!id || seen.has(id)) id = `el_${Date.now().toString(36)}_${i}`;
    seen.add(id);
    const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
    return { ...el, id, x: num(el.x), y: num(el.y), width: Math.max(0, num(el.width, 10)), height: Math.max(0, num(el.height, 10)), rotation: num(el.rotation) };
  });
}

export function pageDto(row) {
  const layout = json(row.layout_json, {}) || {};
  return {
    id: row.id,
    project_id: row.project_id,
    page_order: row.page_order,
    name: row.name,
    is_front: !!row.is_front,
    template_slug: row.template_slug,
    background: json(row.background, null) || layout.background || { color: '#ffffff', image: null },
    elements: layout.elements || [],
    section: layout.section || '',
    updated_at: row.updated_at,
  };
}

/** Rewrite the normalized page_elements rows for a page (called inside a transaction). */
export async function writePageElements(q, pageId, elements) {
  await q('DELETE FROM page_elements WHERE page_id = ?', [pageId]);
  if (!elements.length) return;
  const rows = elements.map((el, z) => [
    pageId, el.id, el.type, el.role || el.shape || el.sizeType || null, z,
    el.x, el.y, el.width, el.height, el.rotation || 0, el.locked ? 1 : 0,
    Number.isInteger(Number(el.articleId)) && Number(el.articleId) > 0 ? Number(el.articleId) : null,
    Number.isInteger(Number(el.adId)) && Number(el.adId) > 0 ? Number(el.adId) : null,
    Number.isInteger(Number(el.mediaId)) && Number(el.mediaId) > 0 ? Number(el.mediaId) : null,
    JSON.stringify(el),
  ]);
  for (let i = 0; i < rows.length; i += 400) {
    await q(
      `INSERT INTO page_elements (page_id, element_uid, type, role, z_index, x, y, width, height, rotation, locked, article_id, advertisement_id, media_id, data) VALUES ?`,
      [rows.slice(i, i + 400)],
    );
  }
}

/** Insert or update one page with its full layout JSON + element rows. */
export async function upsertPage(q, projectId, page, order) {
  const elements = sanitizeElements(page.elements || []);
  const background = page.background || { color: '#ffffff', image: null };
  const layout = JSON.stringify({ version: 1, background, section: String(page.section || '').slice(0, 120), elements });
  let id = Number(page.id) || null;
  if (id) {
    const r = await q(
      `UPDATE newspaper_pages SET page_order=?, name=?, is_front=?, template_slug=?, background=?, layout_json=? WHERE id=? AND project_id=?`,
      [order, String(page.name || `Page ${order + 1}`).slice(0, 190), page.is_front ? 1 : 0, page.template_slug || null, JSON.stringify(background), layout, id, projectId],
    );
    if (!r.affectedRows) id = null;
  }
  if (!id) {
    const r = await q(
      `INSERT INTO newspaper_pages (project_id, page_order, name, is_front, template_slug, background, layout_json) VALUES (?,?,?,?,?,?,?)`,
      [projectId, order, String(page.name || `Page ${order + 1}`).slice(0, 190), page.is_front ? 1 : 0, page.template_slug || null, JSON.stringify(background), layout],
    );
    id = r.insertId;
  }
  await writePageElements(q, id, elements);
  return id;
}

/** Save the full ordered page list of a project; pages missing from the list are deleted. */
export async function saveProjectPages(q, projectId, pages) {
  if (!Array.isArray(pages)) throw badRequest('pages must be an array');
  if (pages.length > 400) throw badRequest('A project can have at most 400 pages');
  const ids = [];
  for (let i = 0; i < pages.length; i++) ids.push(await upsertPage(q, projectId, pages[i], i));
  if (ids.length) await q('DELETE FROM newspaper_pages WHERE project_id = ? AND id NOT IN (?)', [projectId, ids]);
  else await q('DELETE FROM newspaper_pages WHERE project_id = ?', [projectId]);
  // only one front page
  const front = pages.findIndex((p) => p.is_front);
  await q('UPDATE newspaper_pages SET is_front = (id = ?) WHERE project_id = ?', [front >= 0 ? ids[front] : 0, projectId]);
  await q('UPDATE editor_projects SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [projectId]);
  return ids;
}

export async function loadPages(q, projectId) {
  const rows = await q('SELECT * FROM newspaper_pages WHERE project_id = ? ORDER BY page_order, id', [projectId]);
  return rows.map(pageDto);
}
