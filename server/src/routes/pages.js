import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../db.js';
import { validate, idParam, notFound, badRequest } from '../utils/http.js';
import { getOwnedProject, getOwnedPage } from '../services/access.js';
import { loadPages, saveProjectPages, upsertPage, pageDto, sanitizeElements } from '../services/pageStore.js';
import { logActivity } from '../utils/activity.js';
import { mergeSettings } from '../../../shared/pageSizes.js';
import { assertWithin } from '../services/plans.js';

const r = Router();

const pageSchema = z.object({
  id: z.number().int().positive().nullable().optional(),
  name: z.string().max(190).optional(),
  is_front: z.boolean().optional(),
  template_slug: z.string().max(120).nullable().optional(),
  section: z.string().max(120).optional(),
  background: z.object({
    color: z.string().max(40).optional(), image: z.string().max(500).nullable().optional(), opacity: z.number().min(0).max(1).optional(),
    gradient: z.object({ colors: z.array(z.string().max(40)).min(2).max(4), angle: z.number().min(0).max(360) }).nullable().optional(),
  }).nullable().optional(),
  elements: z.array(z.record(z.string(), z.any())).optional().default([]),
});

// ----- project-level page collection -------------------------------------------------
r.get('/projects/:id/pages', async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  res.json(await loadPages(query, p.id));
});

/** Save Design: persists settings + every page (order, elements, backgrounds) atomically. */
r.put('/projects/:id/pages', validate(z.object({ pages: z.array(pageSchema).max(400), settings: z.record(z.string(), z.any()).optional(), name: z.string().max(190).optional() })), async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  const before = (await query('SELECT COUNT(*) n FROM newspaper_pages WHERE project_id = ?', [p.id]))[0].n;
  if (req.body.pages.length > Number(before)) await assertWithin(req.user, 'max_pages', req.body.pages.length);
  await transaction(async (q) => {
    if (req.body.settings || req.body.name) {
      await q('UPDATE editor_projects SET name = COALESCE(?, name), settings = COALESCE(?, settings) WHERE id = ?', [
        req.body.name || null, req.body.settings ? JSON.stringify(mergeSettings(req.body.settings)) : null, p.id,
      ]);
    }
    await saveProjectPages(q, p.id, req.body.pages);
  });
  await logActivity(req.user.id, 'project.save', 'project', p.id, { pages: req.body.pages.length });
  res.json(await loadPages(query, p.id));
});

r.post('/projects/:id/pages', validate(pageSchema.extend({ position: z.number().int().min(0).optional() })), async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  const pages = await loadPages(query, p.id);
  await assertWithin(req.user, 'max_pages', pages.length + 1);
  const pos = Math.min(req.body.position ?? pages.length, pages.length);
  const newPage = { name: req.body.name || `Page ${pos + 1}`, is_front: false, background: req.body.background, elements: req.body.elements, template_slug: req.body.template_slug };
  pages.splice(pos, 0, newPage);
  await transaction((q) => saveProjectPages(q, p.id, pages));
  await logActivity(req.user.id, 'page.create', 'project', p.id, { position: pos });
  res.status(201).json(await loadPages(query, p.id));
});

r.put('/projects/:id/pages/order', validate(z.object({ order: z.array(z.number().int().positive()) })), async (req, res) => {
  const p = await getOwnedProject(req.user.id, idParam(req));
  const pages = await loadPages(query, p.id);
  if (req.body.order.length !== pages.length || !pages.every((pg) => req.body.order.includes(pg.id))) throw badRequest('order must list every page id exactly once');
  await transaction(async (q) => {
    for (let i = 0; i < req.body.order.length; i++) await q('UPDATE newspaper_pages SET page_order = ? WHERE id = ? AND project_id = ?', [i, req.body.order[i], p.id]);
  });
  await logActivity(req.user.id, 'page.reorder', 'project', p.id);
  res.json(await loadPages(query, p.id));
});

// ----- single page --------------------------------------------------------------------
r.get('/pages/:pageId', async (req, res) => {
  res.json(pageDto(await getOwnedPage(req.user.id, idParam(req, 'pageId'))));
});

// partial update: omitted fields (e.g. elements) are kept as they are
const pageUpdateSchema = pageSchema.extend({ elements: z.array(z.record(z.string(), z.any())).optional() }).partial();
r.put('/pages/:pageId', validate(pageUpdateSchema), async (req, res) => {
  const row = await getOwnedPage(req.user.id, idParam(req, 'pageId'));
  const cur = pageDto(row);
  const patch = Object.fromEntries(Object.entries(req.body).filter(([, v]) => v !== undefined));
  const next = { ...cur, ...patch, id: cur.id };
  await transaction(async (q) => {
    await upsertPage(q, row.project_id, next, row.page_order);
    if (req.body.is_front) await q('UPDATE newspaper_pages SET is_front = (id = ?) WHERE project_id = ?', [row.id, row.project_id]);
  });
  await logActivity(req.user.id, 'page.update', 'page', row.id, { fields: Object.keys(req.body) });
  res.json(pageDto((await query('SELECT * FROM newspaper_pages WHERE id = ?', [row.id]))[0]));
});

r.post('/pages/:pageId/duplicate', async (req, res) => {
  const row = await getOwnedPage(req.user.id, idParam(req, 'pageId'));
  const pages = await loadPages(query, row.project_id);
  await assertWithin(req.user, 'max_pages', pages.length + 1);
  const idx = pages.findIndex((p) => p.id === row.id);
  const src = pages[idx];
  const stamp = Date.now().toString(36);
  pages.splice(idx + 1, 0, {
    ...src, id: null, is_front: false, name: `${src.name} (copy)`,
    elements: src.elements.map((e, i) => ({ ...e, id: `${e.id}_c${stamp}${i}`.slice(0, 64) })),
  });
  await transaction((q) => saveProjectPages(q, row.project_id, pages));
  await logActivity(req.user.id, 'page.duplicate', 'page', row.id);
  res.status(201).json(await loadPages(query, row.project_id));
});

r.delete('/pages/:pageId', async (req, res) => {
  const row = await getOwnedPage(req.user.id, idParam(req, 'pageId'));
  const pages = await loadPages(query, row.project_id);
  if (pages.length <= 1) throw badRequest('A project must keep at least one page');
  await transaction((q) => saveProjectPages(q, row.project_id, pages.filter((p) => p.id !== row.id)));
  await logActivity(req.user.id, 'page.delete', 'page', row.id, { name: row.name });
  res.json(await loadPages(query, row.project_id));
});

// ----- element management ---------------------------------------------------------------
async function mutateElements(userId, pageId, fn) {
  const row = await getOwnedPage(userId, pageId);
  const page = pageDto(row);
  const result = fn(page.elements);
  await transaction((q) => upsertPage(q, row.project_id, { ...page, elements: result.elements }, row.page_order));
  return { page: { ...page, elements: result.elements }, value: result.value };
}

r.get('/pages/:pageId/elements', async (req, res) => {
  res.json(pageDto(await getOwnedPage(req.user.id, idParam(req, 'pageId'))).elements);
});

r.post('/pages/:pageId/elements', validate(z.object({ element: z.record(z.string(), z.any()), index: z.number().int().min(0).optional() })), async (req, res) => {
  const [el] = sanitizeElements([req.body.element]);
  const { value } = await mutateElements(req.user.id, idParam(req, 'pageId'), (els) => {
    if (els.some((e) => e.id === el.id)) el.id = `${el.id}_${Date.now().toString(36)}`;
    const next = [...els];
    next.splice(req.body.index ?? next.length, 0, el);
    return { elements: next, value: el };
  });
  res.status(201).json(value);
});

r.patch('/pages/:pageId/elements/:uid', validate(z.record(z.string(), z.any())), async (req, res) => {
  const { value } = await mutateElements(req.user.id, idParam(req, 'pageId'), (els) => {
    const i = els.findIndex((e) => e.id === req.params.uid);
    if (i < 0) throw notFound('Element not found');
    const next = [...els];
    next[i] = sanitizeElements([{ ...els[i], ...req.body, id: els[i].id }])[0];
    return { elements: next, value: next[i] };
  });
  res.json(value);
});

r.delete('/pages/:pageId/elements/:uid', async (req, res) => {
  await mutateElements(req.user.id, idParam(req, 'pageId'), (els) => {
    if (!els.some((e) => e.id === req.params.uid)) throw notFound('Element not found');
    return { elements: els.filter((e) => e.id !== req.params.uid) };
  });
  res.json({ ok: true });
});

/** Move elements (e.g. a whole article) to another page of the same project. */
r.post('/pages/:pageId/elements/move', validate(z.object({ uids: z.array(z.string()).min(1), target_page_id: z.number().int().positive() })), async (req, res) => {
  const src = await getOwnedPage(req.user.id, idParam(req, 'pageId'));
  const dst = await getOwnedPage(req.user.id, req.body.target_page_id);
  if (src.project_id !== dst.project_id) throw badRequest('Pages belong to different projects');
  const sp = pageDto(src);
  const dp = pageDto(dst);
  const moving = sp.elements.filter((e) => req.body.uids.includes(e.id));
  if (!moving.length) throw notFound('No matching elements');
  const ids = new Set(dp.elements.map((e) => e.id));
  const moved = moving.map((e) => (ids.has(e.id) ? { ...e, id: `${e.id}_m${Date.now().toString(36)}` } : e));
  await transaction(async (q) => {
    await upsertPage(q, src.project_id, { ...sp, elements: sp.elements.filter((e) => !req.body.uids.includes(e.id)) }, src.page_order);
    await upsertPage(q, dst.project_id, { ...dp, elements: [...dp.elements, ...moved] }, dst.page_order);
  });
  await logActivity(req.user.id, 'elements.move', 'page', src.id, { to: dst.id, count: moved.length });
  res.json(await loadPages(query, src.project_id));
});

export default r;
