import { one } from '../db.js';
import { notFound } from '../utils/http.js';

export async function getOwnedProject(userId, projectId) {
  const p = await one('SELECT * FROM editor_projects WHERE id = ? AND user_id = ?', [projectId, userId]);
  if (!p) throw notFound('Project not found');
  return p;
}

export async function getOwnedPage(userId, pageId) {
  const p = await one(
    `SELECT pg.* FROM newspaper_pages pg JOIN editor_projects pr ON pr.id = pg.project_id
     WHERE pg.id = ? AND pr.user_id = ?`, [pageId, userId]);
  if (!p) throw notFound('Page not found');
  return p;
}
