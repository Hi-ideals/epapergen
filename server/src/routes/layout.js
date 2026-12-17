import { Router } from 'express';
import { z } from 'zod';
import { query, one, json, transaction } from '../db.js';
import { validate, idParam, notFound, HttpError } from '../utils/http.js';
import { getOwnedProject } from '../services/access.js';
import { loadPages, saveProjectPages } from '../services/pageStore.js';
import { listArticles } from '../services/articleService.js';
import { listAds } from '../services/adService.js';
import { runEngineHeadless } from '../services/renderer.js';
import { logActivity } from '../utils/activity.js';
import { mergeSettings } from '../../../shared/pageSizes.js';
import { assertWithin } from '../services/plans.js';

const r = Router();

async function findTemplate(userId, { template_id, template_slug }) {
  if (!template_id && !template_slug) return null;
  const t = template_id
    ? await one('SELECT * FROM newspaper_templates WHERE id = ? AND (is_system = 1 OR user_id = ?)', [template_id, userId])
    : await one('SELECT * FROM newspaper_templates WHERE slug = ? AND (is_system = 1 OR user_id = ?) ORDER BY is_system LIMIT 1', [template_slug, userId]);
  if (!t) throw notFound('Template not found');
  return { id: t.id, slug: t.slug, name: t.name, config: json(t.config, {}) };
}

r.get('/projects/:id/layout', async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  res.json({ settings: mergeSettings(json(p.settings, {})), pages: await loadPages(query, p.id) });
});

const genSchema = z.object({
  mode: z.enum(['auto', 'template', 'custom']).default('auto'),
  template_id: z.number().int().positive().nullable().optional(),
  template_slug: z.string().max(120).nullable().optional(),
  settings: z.record(z.string(), z.any()).optional(),
  article_ids: z.array(z.number().int().positive()).optional(),
  include_ads: z.boolean().default(true),
  options: z.record(z.string(), z.any()).optional().default({}),
  apply: z.boolean().default(true),
});

/** Server-side AUTO GENERATE: runs the shared engine in headless Chromium with the real fonts. */
r.post('/projects/:id/layout/generate', validate(genSchema), async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  const template = await findTemplate(req.user.id, req.body);
  const settings = mergeSettings({
    ...json(p.settings, {}), ...(req.body.settings || {}),
    // remembered so a later header change in the editor can re-flow the edition the same way
    lastGenerate: { mode: req.body.mode, templateId: template?.id || null, articleIds: req.body.article_ids?.length ? req.body.article_ids : null, includeAds: req.body.include_ads, options: req.body.options || {} },
  });
  let articles = await listArticles(req.user.id, { projectId: p.id });
  if (req.body.article_ids?.length) articles = articles.filter((a) => req.body.article_ids.includes(a.id));
  const ads = req.body.include_ads ? await listAds(req.user.id, { projectId: p.id }) : [];
  let result;
  try {
    result = await runEngineHeadless({ settings, template, articles, ads, mode: req.body.mode, options: { ...req.body.options, includeAds: req.body.include_ads } });
  } catch (e) {
    throw new HttpError(500, `Layout engine failed: ${e.message}`);
  }
  if (req.body.apply) {
    await assertWithin(req.user, 'max_pages', result.pages.length);
    await transaction(async (q) => {
      await q('UPDATE editor_projects SET settings = ?, template_id = ?, last_generated_at = CURRENT_TIMESTAMP WHERE id = ?', [JSON.stringify(result.settings), template?.id || null, p.id]);
      await saveProjectPages(q, p.id, result.pages.map((pg) => ({ ...pg, is_front: pg.isFront, template_slug: pg.templateSlug })));
    });
    await logActivity(req.user.id, 'layout.generate', 'project', p.id, { mode: req.body.mode, template: template?.slug, ...result.report, via: 'server' });
    return res.json({ settings: result.settings, report: result.report, pages: await loadPages(query, p.id) });
  }
  res.json(result);
});

/** Persist a layout generated in the editor (same shared engine, browser fonts). */
r.post('/projects/:id/layout/apply', validate(z.object({
  pages: z.array(z.record(z.string(), z.any())).max(400),
  settings: z.record(z.string(), z.any()).optional(),
  template_id: z.number().int().positive().nullable().optional(),
  mode: z.string().max(20).optional(),
  report: z.record(z.string(), z.any()).optional(),
})), async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  await assertWithin(req.user, 'max_pages', req.body.pages.length);
  await transaction(async (q) => {
    if (req.body.settings) {
      await q('UPDATE editor_projects SET settings = ?, template_id = ?, last_generated_at = CURRENT_TIMESTAMP WHERE id = ?', [
        JSON.stringify(mergeSettings(req.body.settings)), req.body.template_id || null, p.id]);
    }
    await saveProjectPages(q, p.id, req.body.pages.map((pg) => ({ ...pg, id: null, is_front: pg.is_front ?? pg.isFront, template_slug: pg.template_slug ?? pg.templateSlug })));
  });
  await logActivity(req.user.id, 'layout.generate', 'project', p.id, { mode: req.body.mode, ...(req.body.report || {}), via: 'editor' });
  res.json({ pages: await loadPages(query, p.id) });
});

export default r;
