import { query, one } from '../db.js';
import { SYSTEM_TEMPLATES } from '../../../shared/templates.js';

/** Insert/update the built-in templates so new versions appear without re-running the seed. */
export async function syncSystemTemplates() {
  let added = 0;
  for (const t of SYSTEM_TEMPLATES) {
    const ex = await one('SELECT id FROM newspaper_templates WHERE is_system = 1 AND slug = ?', [t.slug]);
    if (ex) {
      await query('UPDATE newspaper_templates SET name = ?, description = ?, category = ?, config = ? WHERE id = ?', [t.name, t.description, t.category, JSON.stringify(t.config), ex.id]);
    } else {
      await query('INSERT INTO newspaper_templates (user_id, slug, name, description, category, is_system, config) VALUES (NULL,?,?,?,?,1,?)', [t.slug, t.name, t.description, t.category, JSON.stringify(t.config)]);
      added++;
    }
  }
  return { total: SYSTEM_TEMPLATES.length, added };
}
