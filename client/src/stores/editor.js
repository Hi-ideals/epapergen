import { create } from 'zustand';
import { api, errorMessage } from '../api/client';
import { toast } from './ui';
import { mergeSettings, computeGeometry } from '@shared/pageSizes.js';
import { uid } from '@shared/elements.js';
import { buildPageChrome } from '@shared/headers.js';
import { fillTeasers } from '@shared/mastheadBuilder.js';
import { generateLayout } from '@shared/layoutEngine.js';
import { layoutPageText, wrapsText } from '@shared/textFlow.js';
import { layoutTextElement } from '@shared/textLayout.js';
import { pageVars } from '@shared/elements.js';
import { articlePageMap } from '@shared/elements.js';
import { measurer } from '../lib/measure';

/** Section title of an existing page header (so restyling keeps "SPORTS", "BUSINESS"…). */
function findSectionTitle(page, settings) {
  const chrome = page.elements.filter((e) => e.chrome && e.type === 'text');
  const pick = chrome.find((e) => e.role === 'sectionTitle')
    || chrome.find((e) => e.align === 'center' && !/\{/.test((e.paragraphs || []).map((p) => p.runs.map((r) => r.text).join('')).join('')) && e.role !== 'masthead');
  const text = pick ? (pick.paragraphs || []).map((p) => p.runs.map((r) => r.text).join('')).join(' ') : '';
  return text || settings.header?.text || 'NEWS';
}

const HISTORY_LIMIT = 150;
const AUTOSAVE_MS = 2500;
let autosaveTimer = null;
let lastCoalesce = { key: null, at: 0 };

const pickPage = (p) => ({
  id: p.id || null, name: p.name, is_front: !!p.is_front, background: p.background || { color: '#ffffff', image: null },
  elements: p.elements || [], template_slug: p.template_slug || null, section: p.section || '',
});

/** Rebuild the header/footer chrome of one page (keeps all content). */
function rebuildChrome(page, index, settings, templates) {
  const tpl = templates.find((t) => t.slug === page.template_slug);
  const ch = buildPageChrome({
    measurer, settings, isFront: !!page.is_front, pageNumber: index + 1,
    sectionTitle: page.section || findSectionTitle(page, settings), accent: tpl?.config?.style?.accent || '#b91c1c',
  });
  return { page: { ...page, elements: [...ch.elements, ...page.elements.filter((e) => !e.chrome)] }, chrome: ch };
}

/** With "outer page number" the number side depends on odd/even: rebuild page tops after reordering. */
function reflowOuter(pages, settings, templates) {
  if (settings.innerHeaderStyle !== 'builder' || !settings.pageTop?.layout?.outer) return pages;
  return pages.map((p, i) => (!p.is_front && p.elements.some((e) => e.chrome) ? rebuildChrome(p, i, settings, templates).page : p));
}

const newIds = (els) => {
  const map = new Map();
  const groupMap = new Map();
  const threadMap = new Map();
  return els.map((e) => {
    const id = uid();
    map.set(e.id, id);
    let groupId = e.groupId;
    if (groupId) {
      if (!groupMap.has(groupId)) groupMap.set(groupId, uid('grp'));
      groupId = groupMap.get(groupId);
    }
    let threadId = e.threadId;
    if (threadId) {
      if (!threadMap.has(threadId)) threadMap.set(threadId, uid('thr'));
      threadId = threadMap.get(threadId);
    }
    return { ...structuredClone(e), id, groupId, ...(threadId ? { threadId } : {}) };
  });
};

export const useEditor = create((set, get) => ({
  projectId: null,
  projectName: '',
  settings: mergeSettings({}),
  pages: [],
  current: 0,
  selected: [],
  past: [],
  future: [],
  dirty: false,
  saving: false,
  lastSaved: null,
  loading: true,
  loadError: null,
  zoom: 0.5,
  editingTextId: null,
  clipboard: [],
  articles: [],
  ads: [],
  media: [],
  templates: [],
  categories: [],
  guides: [],
  placeSpan: 2,
  setPlaceSpan(n) { set({ placeSpan: n }); },

  // ------------------------------------------------------------------ loading ---
  async load(projectId) {
    set({ loading: true, loadError: null, projectId, past: [], future: [], selected: [], current: 0, dirty: false });
    try {
      const [proj, articles, ads, media, templates, categories] = await Promise.all([
        api.get(`/projects/${projectId}`), api.get('/articles', { params: { project_id: projectId } }),
        api.get('/advertisements', { params: { project_id: projectId } }), api.get('/media'), api.get('/templates'), api.get('/categories'),
      ]);
      set({
        projectName: proj.data.name, settings: mergeSettings(proj.data.settings), pages: proj.data.pages.map(pickPage),
        articles: articles.data, ads: ads.data, media: media.data, templates: templates.data, categories: categories.data,
        loading: false, lastSaved: new Date(),
      });
    } catch (e) {
      set({ loading: false, loadError: errorMessage(e) });
    }
  },
  async refresh(which) {
    const id = get().projectId;
    const map = {
      articles: () => api.get('/articles', { params: { project_id: id } }),
      ads: () => api.get('/advertisements', { params: { project_id: id } }),
      media: () => api.get('/media'),
      templates: () => api.get('/templates'),
      categories: () => api.get('/categories'),
    };
    try {
      const { data } = await map[which]();
      set({ [which]: data });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  },

  // ------------------------------------------------------------------ history ---
  commit(updater, coalesceKey = null) {
    const s = get();
    const before = { pages: s.pages, settings: s.settings };
    const patch = updater(s);
    if (!patch) return;
    const now = Date.now();
    const coalesce = coalesceKey && lastCoalesce.key === coalesceKey && now - lastCoalesce.at < 800;
    lastCoalesce = { key: coalesceKey, at: now };
    set({
      ...patch,
      past: coalesce ? s.past : [...s.past.slice(-HISTORY_LIMIT + 1), before],
      future: [],
      dirty: true,
    });
    get().scheduleAutosave();
  },
  undo() {
    const s = get();
    if (!s.past.length) return;
    const prev = s.past[s.past.length - 1];
    set({
      past: s.past.slice(0, -1), future: [{ pages: s.pages, settings: s.settings }, ...s.future],
      pages: prev.pages, settings: prev.settings, current: Math.min(s.current, prev.pages.length - 1), selected: [], dirty: true, editingTextId: null,
    });
    get().scheduleAutosave();
  },
  redo() {
    const s = get();
    if (!s.future.length) return;
    const next = s.future[0];
    set({
      future: s.future.slice(1), past: [...s.past, { pages: s.pages, settings: s.settings }],
      pages: next.pages, settings: next.settings, current: Math.min(s.current, next.pages.length - 1), selected: [], dirty: true,
    });
    get().scheduleAutosave();
  },

  // ------------------------------------------------------------------ saving ----
  scheduleAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(() => get().save({ silent: true }), AUTOSAVE_MS);
  },
  async save({ silent = false } = {}) {
    const s = get();
    if (s.saving) {
      get().scheduleAutosave();
      return false;
    }
    clearTimeout(autosaveTimer);
    const sentPages = s.pages;
    const sentSettings = s.settings;
    set({ saving: true });
    try {
      const { data } = await api.put(`/projects/${s.projectId}/pages`, {
        pages: sentPages.map(pickPage), settings: sentSettings, name: s.projectName,
      });
      // attach server ids to local pages (keep any edits made during the request)
      set((cur) => ({
        // pages saved without an id get the id the server assigned (matched by position in the sent list)
        pages: cur.pages.map((p) => {
          if (p.id) return p;
          const j = sentPages.indexOf(p);
          return j >= 0 && data[j] ? { ...p, id: data[j].id } : p;
        }),
        saving: false, dirty: cur.pages !== sentPages || cur.settings !== sentSettings, lastSaved: new Date(),
      }));
      if (!silent) toast.success('Design saved');
      return true;
    } catch (e) {
      set({ saving: false });
      toast.error(`Save failed: ${errorMessage(e)}`);
      return false;
    }
  },

  // ------------------------------------------------------------------ view ------
  setZoom(z) { set({ zoom: Math.max(0.1, Math.min(4, z)) }); },
  setCurrent(i) { set({ current: Math.max(0, Math.min(get().pages.length - 1, i)), selected: [], editingTextId: null }); },
  select(ids, additive = false) {
    const s = get();
    if (!additive) return set({ selected: ids });
    const cur = new Set(s.selected);
    for (const id of ids) cur.has(id) ? cur.delete(id) : cur.add(id);
    set({ selected: [...cur] });
  },
  selectAll() {
    const p = get().pages[get().current];
    if (get().headerEdit?.pageIndex === get().current) return set({ selected: get().headerEditParts().filter((e) => !e.locked).map((e) => e.id) });
    set({ selected: p.elements.filter((e) => !e.locked && e.visible !== false).map((e) => e.id) });
  },
  setEditingText(id) { set({ editingTextId: id }); },
  setGuides(guides) { set({ guides }); },
  setProjectName(name) { set({ projectName: name, dirty: true }); get().scheduleAutosave(); },

  // ------------------------------------------------------------------ settings --
  updateSettings(patch, coalesceKey) {
    get().commit((s) => ({ settings: mergeSettings({ ...s.settings, ...patch }) }), coalesceKey);
  },

  // ------------------------------------------------------------------ elements --
  currentPage() { const s = get(); return s.pages[s.current]; },
  updatePage(index, fn, coalesceKey) {
    get().commit((s) => {
      const pages = s.pages.slice();
      pages[index] = { ...pages[index], ...fn(pages[index]) };
      return { pages };
    }, coalesceKey);
  },
  updateElements(ids, patch, coalesceKey) {
    const idSet = new Set(ids);
    get().updatePage(get().current, (p) => ({
      elements: p.elements.map((e) => (idSet.has(e.id) ? { ...e, ...(typeof patch === 'function' ? patch(e) : patch) } : e)),
    }), coalesceKey);
  },
  addElements(els, { select = true } = {}) {
    if (!els.length) return;
    const he = get().headerEdit;
    if (he && get().current === he.pageIndex) {
      // designing the header: things added far below the header are brought up into it
      const g = computeGeometry(get().settings);
      const limit = get().headerEditBottom() + 40;
      els = els.map((e) => (e.y > limit ? { ...e, y: g.contentY + 8 } : e));
    }
    get().updatePage(get().current, (p) => ({ elements: [...p.elements, ...els] }));
    if (select) set({ selected: els.map((e) => e.id) });
  },
  deleteSelected() {
    const s = get();
    const ids = new Set(s.selected);
    const page = s.pages[s.current];
    const deletable = page.elements.filter((e) => ids.has(e.id) && !e.locked);
    if (!deletable.length) return;
    const del = new Set(deletable.map((e) => e.id));
    get().updatePage(s.current, (p) => ({ elements: p.elements.filter((e) => !del.has(e.id)) }));
    set({ selected: [], editingTextId: null });
  },
  duplicateSelected() {
    const s = get();
    const page = s.pages[s.current];
    const ids = new Set(s.selected);
    const src = page.elements.filter((e) => ids.has(e.id));
    if (!src.length) return;
    const copies = newIds(src).map((e) => ({ ...e, x: e.x + 12, y: e.y + 12, locked: false }));
    get().addElements(copies);
  },
  copySelected(cut = false) {
    const s = get();
    const ids = new Set(s.selected);
    const els = s.pages[s.current].elements.filter((e) => ids.has(e.id));
    if (!els.length) return;
    set({ clipboard: structuredClone(els) });
    if (cut) get().deleteSelected();
    toast.info(`${els.length} element${els.length > 1 ? 's' : ''} ${cut ? 'cut' : 'copied'}`);
  },
  paste() {
    const s = get();
    if (!s.clipboard.length) return;
    const page = s.pages[s.current];
    const existing = new Set(page.elements.map((e) => `${Math.round(e.x)}:${Math.round(e.y)}`));
    const offset = s.clipboard.some((e) => existing.has(`${Math.round(e.x)}:${Math.round(e.y)}`)) ? 12 : 0;
    get().addElements(newIds(s.clipboard).map((e) => ({ ...e, x: e.x + offset, y: e.y + offset, locked: false })));
  },
  reorderSelected(mode) {
    const s = get();
    const ids = new Set(s.selected);
    if (!ids.size) return;
    get().updatePage(s.current, (p) => {
      const els = p.elements.slice();
      const sel = els.filter((e) => ids.has(e.id));
      const rest = els.filter((e) => !ids.has(e.id));
      if (mode === 'front') return { elements: [...rest, ...sel] };
      if (mode === 'back') return { elements: [...sel, ...rest] };
      if (mode === 'forward') {
        for (let i = els.length - 2; i >= 0; i--) if (ids.has(els[i].id) && !ids.has(els[i + 1].id)) [els[i], els[i + 1]] = [els[i + 1], els[i]];
      } else {
        for (let i = 1; i < els.length; i++) if (ids.has(els[i].id) && !ids.has(els[i - 1].id)) [els[i], els[i - 1]] = [els[i - 1], els[i]];
      }
      return { elements: els };
    });
  },
  toggleLock() {
    const s = get();
    const els = s.pages[s.current].elements.filter((e) => s.selected.includes(e.id));
    const lock = !els.every((e) => e.locked);
    get().updateElements(s.selected, { locked: lock });
  },
  align(mode) {
    const s = get();
    const page = s.pages[s.current];
    const els = page.elements.filter((e) => s.selected.includes(e.id) && !e.locked);
    if (!els.length) return;
    const g = computeGeometry(s.settings);
    const box = els.length > 1
      ? { x0: Math.min(...els.map((e) => e.x)), y0: Math.min(...els.map((e) => e.y)), x1: Math.max(...els.map((e) => e.x + e.width)), y1: Math.max(...els.map((e) => e.y + e.height)) }
      : { x0: g.contentX, y0: g.contentY, x1: g.contentX + g.contentW, y1: g.contentY + g.contentH };
    const fn = {
      left: (e) => ({ x: box.x0 }), right: (e) => ({ x: box.x1 - e.width }), hcenter: (e) => ({ x: (box.x0 + box.x1 - e.width) / 2 }),
      top: (e) => ({ y: box.y0 }), bottom: (e) => ({ y: box.y1 - e.height }), vcenter: (e) => ({ y: (box.y0 + box.y1 - e.height) / 2 }),
    }[mode];
    get().updateElements(els.map((e) => e.id), fn);
  },
  distribute(axis) {
    const s = get();
    const els = s.pages[s.current].elements.filter((e) => s.selected.includes(e.id) && !e.locked);
    if (els.length < 3) return toast.info('Select at least three elements to distribute');
    const k = axis === 'h' ? 'x' : 'y';
    const size = axis === 'h' ? 'width' : 'height';
    const sorted = [...els].sort((a, b) => a[k] - b[k]);
    const start = sorted[0][k];
    const end = sorted[sorted.length - 1][k] + sorted[sorted.length - 1][size];
    const total = sorted.reduce((t, e) => t + e[size], 0);
    const gap = (end - start - total) / (sorted.length - 1);
    let pos = start;
    const target = new Map();
    for (const e of sorted) { target.set(e.id, pos); pos += e[size] + gap; }
    get().updateElements(sorted.map((e) => e.id), (e) => ({ [k]: target.get(e.id) }));
  },
  nudge(dx, dy) {
    const s = get();
    const ids = s.pages[s.current].elements.filter((e) => s.selected.includes(e.id) && !e.locked).map((e) => e.id);
    if (ids.length) get().updateElements(ids, (e) => ({ x: e.x + dx, y: e.y + dy }), 'nudge');
  },
  selectArticleGroup() {
    const s = get();
    const page = s.pages[s.current];
    const groups = new Set(page.elements.filter((e) => s.selected.includes(e.id) && e.groupId).map((e) => e.groupId));
    if (!groups.size) return;
    set({ selected: page.elements.filter((e) => groups.has(e.groupId)).map((e) => e.id) });
  },
  /**
   * A whole article (every element of one groupId) was dragged by dx/dy. If it was dropped onto
   * another article, the two swap places: each one is fitted into the other's space (width scaled,
   * story columns lengthened/shortened to the space's height). Returns false when it was not
   * dropped on another article, so the caller just moves it.
   */
  dropArticle(ids, dx, dy) {
    const s = get();
    const page = s.pages[s.current];
    if (!page) return false;
    const idSet = new Set(ids);
    const moving = page.elements.filter((e) => idSet.has(e.id));
    const gids = new Set(moving.map((e) => e.groupId).filter(Boolean));
    if (gids.size !== 1) return false;
    const gid = [...gids][0];
    if (!page.elements.filter((e) => e.groupId === gid && !e.chrome).every((e) => idSet.has(e.id))) return false;
    const box = (els) => {
      const x0 = Math.min(...els.map((e) => e.x)); const y0 = Math.min(...els.map((e) => e.y));
      const x1 = Math.max(...els.map((e) => e.x + e.width)); const y1 = Math.max(...els.map((e) => e.y + e.height));
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };
    const oldA = box(moving);
    const newA = { ...oldA, x: oldA.x + dx, y: oldA.y + dy };
    const groups = new Map();
    for (const e of page.elements) {
      if (!e.groupId || e.groupId === gid || e.chrome || e.visible === false) continue;
      if (!groups.has(e.groupId)) groups.set(e.groupId, []);
      groups.get(e.groupId).push(e);
    }
    const cx = newA.x + newA.w / 2; const cy = newA.y + newA.h / 2;
    let target = null;
    for (const [g, els] of groups) {
      if (els.some((e) => e.locked)) continue;
      const b = box(els);
      const ox = Math.max(0, Math.min(newA.x + newA.w, b.x + b.w) - Math.max(newA.x, b.x));
      const oy = Math.max(0, Math.min(newA.y + newA.h, b.y + b.h) - Math.max(newA.y, b.y));
      const score = (ox * oy) / Math.min(newA.w * newA.h, b.w * b.h);
      const centreIn = cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h;
      if ((centreIn || score >= 0.5) && (!target || score > target.score)) target = { g, els, b, score };
    }
    if (!target) return false;

    const g = computeGeometry(s.settings);
    const vars = pageVars({ settings: s.settings }, s.current, s.pages.length);
    const added = [];
    const removed = new Set();
    // same width: move it and lengthen / shorten the story columns to the space's height
    const fit = (els, from, slot) => {
      const dh = slot.h - from.h;
      const bottom = from.y + from.h;
      const tol = 30;
      return new Map(els.map((e) => {
        let y = slot.y + (e.y - from.y);
        let height = e.height;
        const atBottom = e.y + e.height >= bottom - tol;
        if (atBottom && e.threadId) height = Math.max(20, e.height + dh);
        else if (atBottom && e.height < 40) y += dh; // "Continued on…" line / end marks
        return [e.id, { x: slot.x + (e.x - from.x), y, height }];
      }));
    };
    // different width: rebuild the article in the space — heading items stacked across the full
    // width, then the story in as many columns as the space has
    const restack = (els, slot) => {
      const out = new Map();
      let colXs = g.columnXs.filter((x) => x >= slot.x - 3 && x + g.colW <= slot.x + slot.w + 3);
      let colW = g.colW;
      if (!colXs.length) { colXs = [slot.x]; colW = slot.w; }
      const X = colXs[0];
      const W = colXs[colXs.length - 1] + colW - X;
      const body = els.filter((e) => e.threadId).sort((p, q) => (p.threadIndex ?? 0) - (q.threadIndex ?? 0));
      const jump = els.find((e) => e.role === 'jump');
      const head = els.filter((e) => !e.threadId && e !== jump).sort((p, q) => p.y - q.y || p.x - q.x);
      let y = slot.y;
      for (const e of head) {
        let h;
        if (e.type === 'text') {
          const pad = Number(e.padding) || 0;
          const need = (fs) => layoutTextElement(measurer, { ...e, fontSize: fs, width: W }, vars).height + pad * 2 + 1;
          let fs = Number(e.fontSize) || 12;
          // a headline squeezed into fewer columns gets a smaller size instead of many more lines
          if (W < e.width - 2 && fs > 12) {
            const min = Math.max(12, fs * 0.55);
            while (fs > min && need(fs) > e.height * 1.25) fs = Math.max(min, fs * 0.93);
          }
          h = Math.max(8, Math.ceil(need(fs)));
          out.set(e.id, { x: X, y, width: W, height: h, fontSize: fs });
          y += h + 4;
          continue;
        } else {
          h = Math.min(e.height * (W / e.width), slot.h * 0.45);
        }
        out.set(e.id, { x: X, y, width: W, height: h });
        y += h + (e.type === 'image' ? 3 : 4);
      }
      const n = colXs.length;
      let bottom = slot.y + slot.h - (jump ? jump.height + 2 : 0);
      let bodyH = Math.max(20, bottom - y);
      // balance the columns when the story is shorter than the space
      if (body.length) {
        const b0 = body[0];
        const full = layoutTextElement(measurer, { ...b0, paragraphs: b0.threadParagraphs || b0.paragraphs, width: colW, height: 1e6, verticalAlign: 'top' }, vars);
        const lh = (Number(b0.fontSize) || 10) * (Number(b0.lineHeight) || 1.2);
        const balanced = Math.ceil(full.height / n / lh + 1) * lh + (Number(b0.padding) || 0) * 2;
        if (balanced < bodyH) { bodyH = balanced; bottom = y + bodyH; }
      }
      body.forEach((e, i) => {
        if (i >= n) { removed.add(e.id); return; }
        out.set(e.id, { x: colXs[i], y, width: colW, height: bodyH, threadIndex: i });
      });
      if (body.length) {
        for (let i = body.length; i < n; i++) {
          added.push({ ...body[0], id: uid(), x: colXs[i], y, width: colW, height: bodyH, threadIndex: i });
        }
      }
      if (jump) out.set(jump.id, { x: colXs[n - 1], y: bottom + 2, width: colW });
      return out;
    };
    const same = Math.abs(target.b.w / oldA.w - 1) < 0.08;
    const patches = same
      ? new Map([...fit(moving, oldA, target.b), ...fit(target.els, target.b, oldA)])
      : new Map([...restack(moving, target.b), ...restack(target.els, oldA)]);
    get().commit((st) => {
      const pages = st.pages.slice();
      const els = page.elements.filter((e) => !removed.has(e.id)).map((e) => (patches.has(e.id) ? { ...e, ...patches.get(e.id) } : e));
      pages[st.current] = { ...page, elements: [...els, ...added] };
      return { pages, selected: ids.filter((id) => !removed.has(id)) };
    });
    get().autoFitStories();
    toast.success('Articles swapped places (Ctrl+Z to undo)');
    return true;
  },
  moveSelectionToPage(targetIndex) {
    const s = get();
    if (targetIndex === s.current) return;
    const ids = new Set(s.selected);
    const moving = s.pages[s.current].elements.filter((e) => ids.has(e.id));
    if (!moving.length) return;
    get().commit((st) => {
      const pages = st.pages.slice();
      pages[st.current] = { ...pages[st.current], elements: pages[st.current].elements.filter((e) => !ids.has(e.id)) };
      pages[targetIndex] = { ...pages[targetIndex], elements: [...pages[targetIndex].elements, ...moving] };
      return { pages, selected: [] };
    });
    toast.success(`Moved ${moving.length} element(s) to “${s.pages[targetIndex].name}”`);
  },

  // ------------------------------------------------------------------ pages -----
  addPage(afterIndex = get().current) {
    get().commit((s) => {
      const pages = s.pages.slice();
      pages.splice(afterIndex + 1, 0, { id: null, name: `Page ${pages.length + 1}`, is_front: false, background: { color: '#ffffff', image: null }, elements: [], template_slug: null, section: '' });
      return { pages: reflowOuter(pages, s.settings, s.templates), current: afterIndex + 1, selected: [] };
    });
  },
  duplicatePage(index) {
    get().commit((s) => {
      const pages = s.pages.slice();
      const src = pages[index];
      pages.splice(index + 1, 0, { ...src, id: null, is_front: false, name: `${src.name} (copy)`, elements: newIds(src.elements) });
      return { pages: reflowOuter(pages, s.settings, s.templates), current: index + 1, selected: [] };
    });
  },
  deletePage(index) {
    if (get().pages.length <= 1) return toast.warn('A newspaper needs at least one page');
    get().commit((s) => {
      const pages = reflowOuter(s.pages.filter((_, i) => i !== index), s.settings, s.templates);
      return { pages, current: Math.min(s.current >= index ? Math.max(0, s.current - 1) : s.current, pages.length - 1), selected: [] };
    });
  },
  renamePage(index, name) { get().updatePage(index, () => ({ name: name.slice(0, 190) })); },
  movePage(from, to) {
    if (from === to || to < 0 || to >= get().pages.length) return;
    get().commit((s) => {
      const pages = s.pages.slice();
      const [p] = pages.splice(from, 1);
      pages.splice(to, 0, p);
      const curPage = s.pages[s.current];
      const cur = pages.indexOf(curPage);
      return { pages: reflowOuter(pages, s.settings, s.templates), current: cur };
    });
  },
  setFrontPage(index) {
    get().commit((s) => ({ pages: s.pages.map((p, i) => ({ ...p, is_front: i === index })) }));
  },
  /** Set the page name shown in the inner page top (e.g. "बिहार", "SPORTS") and redraw that header. */
  setPageSection(index, section, coalesceKey) {
    get().commit((s) => {
      const pages = s.pages.slice();
      pages[index] = rebuildChrome({ ...pages[index], section }, index, s.settings, s.templates).page;
      return { pages };
    }, coalesceKey);
  },
  /**
   * Lay out ONLY the current page with a template, using articles and ads that are not
   * already on other pages. Stories that do not fit are left for other pages (no jumps).
   */
  applyTemplateToPage(template) {
    const s = get();
    const idx = s.current;
    const page = s.pages[idx];
    const usedArticles = new Set();
    const usedAds = new Set();
    s.pages.forEach((p, i) => {
      if (i === idx) return;
      for (const e of p.elements) {
        if (e.articleId && !e.chrome) usedArticles.add(e.articleId);
        if (e.adId) usedAds.add(e.adId);
      }
    });
    const result = generateLayout({
      measurer, settings: s.settings, mode: 'template',
      template: { id: template.id, slug: template.slug, config: template.config },
      articles: s.articles.filter((a) => !usedArticles.has(a.id)),
      ads: s.ads.filter((a) => !usedAds.has(a.id)),
      options: { singlePage: true, maxPages: 1, frontPage: !!page.is_front, startPageNumber: idx + 1 },
    });
    const np = result.pages[0];
    let next = {
      ...page, elements: np.elements, template_slug: template.slug,
      background: template.config?.style?.background ? np.background : page.background,
      section: page.section || np.section || '',
    };
    if (page.section) next = rebuildChrome(next, idx, s.settings, s.templates).page;
    get().commit((st) => {
      const pages = st.pages.slice();
      pages[idx] = next;
      return { pages: fillTeasers(pages, st.articles, articlePageMap(pages)), selected: [], settings: mergeSettings({ ...st.settings, lastGenerate: null }) };
    });
    return result.report;
  },
  /**
   * After a picture is moved/resized inside a story, text that no longer fits is
   * kept visible by growing the story's last column down into free space.
   * Returns the number of frames that still overflow.
   */
  autoFitStories(pageIndex = get().current) {
    const s = get();
    const page = s.pages[pageIndex];
    if (!page) return 0;
    const g = computeGeometry(s.settings);
    const vars = pageVars({ settings: s.settings }, pageIndex, s.pages.length);
    let els = page.elements;
    const footerTop = Math.min(g.contentY + g.contentH, ...els.filter((e) => e.chrome && e.y > g.pageH / 2).map((e) => e.y)) - 4;
    let changed = false;
    // a picture / ad / caption that lies completely above or below a column is a hard limit for it
    // (only pictures that sit INSIDE the column are flowed around). Ignoring them here made a column
    // stretch up under the picture above it, e.g. when a whole article was dragged below a photo.
    const obstacle = (o, fr) => o.id !== fr.id && o.visible !== false && !(fr.threadId && o.threadId === fr.threadId)
      && o.x < fr.x + fr.width - 1 && o.x + o.width > fr.x + 1;

    // 1. story columns stretch UP into space a picture left behind
    els = els.map((fr) => {
      if (!fr.threadId || fr.locked) return fr;
      const above = els.filter((o) => obstacle(o, fr) && o.y + o.height <= fr.y + 1);
      const topLimit = Math.max(g.contentY, ...above.map((o) => o.y + o.height + 5));
      if (topLimit < fr.y - 2) { changed = true; return { ...fr, y: topLimit, height: fr.height + (fr.y - topLimit) }; }
      return fr;
    });

    // 2. the last column grows DOWN when text no longer fits
    let lay = layoutPageText(measurer, els, vars);
    for (const [id, l] of lay) {
      if (!l.overflow) continue;
      const fr = els.find((e) => e.id === id);
      if (!fr || fr.locked || fr.chrome) continue;
      const below = els.filter((o) => obstacle(o, fr) && o.y >= fr.y + fr.height - 1);
      const limit = Math.min(footerTop, ...below.map((o) => o.y - 4));
      const step = l.lineHeight || 12;
      let h = fr.height;
      while (h + step <= limit - fr.y + 0.5) {
        h += step;
        const trial = els.map((e) => (e.id === id ? { ...e, height: h } : e));
        const tl = layoutPageText(measurer, trial, vars);
        els = trial;
        lay = tl;
        changed = true;
        if (!tl.get(id)?.overflow) break;
      }
    }
    if (changed) {
      const pages = s.pages.slice();
      pages[pageIndex] = { ...page, elements: els };
      set({ pages, dirty: true });
      get().scheduleAutosave();
    }
    const still = [...layoutPageText(measurer, els, vars).values()].filter((l) => l.overflow).length;
    if (still) toast.warn('Some story text no longer fits after moving the picture. Make the picture smaller, move it, or drag the last column frame longer (the red + marks the column).');
    return still;
  },
  /** Re-pick front-page headline teasers (after articles changed or pages were rearranged). */
  refreshTeasers() {
    const s = get();
    get().commit(() => ({ pages: fillTeasers(s.pages, s.articles, articlePageMap(s.pages)) }));
  },
  setBackground(bg, allPages = false) {
    get().commit((s) => ({
      pages: s.pages.map((p, i) => (allPages || i === s.current ? { ...p, background: { ...p.background, ...bg } } : p)),
    }), 'bg');
  },
  /** Change masthead / running-header style or colours and rebuild the header of every page. */
  /**
   * Change masthead / page-top style, colours or texts and rebuild the header of every page.
   * If the header becomes taller or shorter, the content makes room for it:
   *  - an edition made with AUTO GENERATE is re-flowed with the same mode, template and stories;
   *  - hand-made pages are shifted below the new header (anything pushed past the footer is reported).
   * Returns { overlaps, reflowed, shifted }.
   */
  applyHeaderSettings(patch, coalesceKey, basePages) {
    const s0 = get();
    const s = basePages ? { ...s0, pages: basePages } : s0;
    const settings = mergeSettings({ ...s.settings, ...patch, headerColors: { ...s.settings.headerColors, ...(patch.headerColors || {}) } });
    const geomChanged = s.pages.some((p, i) => {
      const sec = p.section || findSectionTitle(p, s.settings);
      const before = buildPageChrome({ measurer, settings: s.settings, isFront: !!p.is_front, pageNumber: i + 1, sectionTitle: sec });
      const after = buildPageChrome({ measurer, settings, isFront: !!p.is_front, pageNumber: i + 1, sectionTitle: sec });
      return Math.abs(before.top - after.top) > 1 || Math.abs(before.bottom - after.bottom) > 1;
    });
    const hasContent = s.pages.some((p) => p.elements.some((e) => !e.chrome));
    const lg = settings.lastGenerate;

    // ---- 1. re-flow an auto-generated edition with the new header
    if (geomChanged && hasContent && lg && settings.autoReflow !== false) {
      const tpl = lg.templateId ? s.templates.find((t) => t.id === lg.templateId) : null;
      const result = generateLayout({
        measurer, settings, mode: lg.mode || 'auto',
        template: tpl ? { id: tpl.id, slug: tpl.slug, config: tpl.config } : null,
        articles: lg.articleIds ? s.articles.filter((a) => lg.articleIds.includes(a.id)) : s.articles,
        ads: lg.includeAds === false ? [] : s.ads,
        options: { ...(lg.options || {}), includeAds: lg.includeAds !== false },
      });
      let pages = result.pages.map((p, i) => {
        const prev = s.pages[i];
        const page = {
          id: prev?.id ?? null, name: p.name, is_front: !!p.isFront, background: prev?.background || p.background,
          elements: p.elements, template_slug: p.templateSlug || null, section: prev?.section || p.section || '',
        };
        // keep page names the user typed for the header
        return prev?.section && prev.section !== p.section ? rebuildChrome(page, i, settings, s.templates).page : page;
      });
      pages = fillTeasers(pages, s.articles, articlePageMap(pages));
      get().commit(() => ({ settings, pages, current: Math.min(s.current, pages.length - 1), selected: [] }), coalesceKey);
      return { overlaps: 0, reflowed: pages.length, shifted: 0 };
    }

    // ---- 2. rebuild headers; shift hand-made content below a taller/shorter header
    let overlaps = 0;
    let shifted = 0;
    const pages = s.pages.map((p, i) => {
      const sec = p.section || findSectionTitle(p, settings);
      const before = buildPageChrome({ measurer, settings: s.settings, isFront: !!p.is_front, pageNumber: i + 1, sectionTitle: sec });
      const { page, chrome: ch } = rebuildChrome({ ...p, section: sec }, i, settings, s.templates);
      const dy = ch.top - before.top;
      let els = page.elements;
      if (Math.abs(dy) > 1 && els.some((e) => !e.chrome)) {
        els = els.map((e) => (e.chrome || e.locked ? e : { ...e, y: e.y + dy }));
        shifted++;
      }
      overlaps += els.filter((e) => !e.chrome && e.visible !== false && (e.y < ch.top - 1 || e.y + e.height > ch.bottom + 1)).length;
      return { ...page, elements: els };
    });
    const filled = fillTeasers(pages, s.articles, articlePageMap(pages));
    get().commit(() => ({ settings, pages: filled }), coalesceKey);
    return { overlaps, reflowed: 0, shifted };
  },
  // ---------------------------------------------------------------- free-form header design
  headerEdit: null, // { pageIndex, contentIds, startPages, startSettings }
  /** Start designing the header right on the front page. blank: start empty instead of from the current header. */
  startHeaderEdit({ blank = false } = {}) {
    const s = get();
    if (s.headerEdit) return;
    let idx = s.pages.findIndex((p) => p.is_front);
    if (idx < 0) idx = 0;
    const page = s.pages[idx];
    if (!page) return;
    const ch = buildPageChrome({ measurer, settings: s.settings, isFront: true, pageNumber: idx + 1, sectionTitle: page.section || '' });
    const isHead = (e) => e.chrome && e.y < ch.top - 1;
    const parts = blank ? [] : page.elements.filter((e) => isHead(e) && !e.placeholder).map((e) => {
      const { chrome, ...rest } = e; void chrome;
      return { ...rest, id: uid('hd'), locked: false };
    });
    const contentIds = page.elements.filter((e) => !e.chrome).map((e) => e.id);
    const pages = s.pages.slice();
    pages[idx] = { ...page, elements: [...page.elements.filter((e) => !isHead(e)), ...parts] };
    set({ headerEdit: { pageIndex: idx, contentIds, startPages: s.pages, startSettings: s.settings, startTop: ch.top }, pages, current: idx, selected: [], dirty: true });
  },
  /** Elements that currently make up the header being designed. */
  headerEditParts() {
    const { headerEdit: he, pages } = get();
    if (!he) return [];
    const cset = new Set(he.contentIds);
    return (pages[he.pageIndex]?.elements || []).filter((e) => !e.chrome && !cset.has(e.id) && e.visible !== false);
  },
  /** Bottom of the header being designed (page px). */
  headerEditBottom() {
    const parts = get().headerEditParts();
    const g = computeGeometry(get().settings);
    if (!parts.length) return g.contentY + 60;
    return Math.max(...parts.map((e) => e.y + e.height)) + 4;
  },
  /** Save the design as the front-page header. */
  finishHeaderEdit() {
    const s = get();
    const he = s.headerEdit;
    if (!he) return null;
    const parts = get().headerEditParts();
    if (!parts.length) { get().cancelHeaderEdit(); toast.info('The header was empty, so nothing changed.'); return null; }
    const bottom = get().headerEditBottom();
    const partIds = new Set(parts.map((e) => e.id));
    const custom = { bottom, elements: parts.map(({ id, chrome, ...rest }) => { void id; void chrome; return rest; }) };
    const base = s.pages.slice();
    base[he.pageIndex] = { ...base[he.pageIndex], elements: base[he.pageIndex].elements.filter((e) => !partIds.has(e.id)) };
    set({ headerEdit: null, selected: [] });
    const m = s.settings.masthead;
    const r = get().applyHeaderSettings({
      mastheadStyle: 'builder',
      masthead: { ...m, preset: 'canvas', layout: { ...m.layout, mode: 'canvas' }, custom },
    }, null, base);
    // one undo step takes you back to before the design started
    set((st) => ({ past: [...st.past.slice(0, -1), { pages: he.startPages, settings: he.startSettings }] }));
    return r;
  },
  cancelHeaderEdit() {
    const he = get().headerEdit;
    if (!he) return;
    set({ headerEdit: null, pages: he.startPages, settings: he.startSettings, selected: [], editingTextId: null, dirty: true });
    get().scheduleAutosave();
  },
  replaceAllPages(pages, settings) {
    get().commit(() => ({ pages: pages.map(pickPage), settings: settings ? mergeSettings(settings) : get().settings, current: 0, selected: [] }));
  },
}));

// handy for debugging in the browser console (development only)
if (import.meta.env.DEV && typeof window !== 'undefined') window.__editor = useEditor;
