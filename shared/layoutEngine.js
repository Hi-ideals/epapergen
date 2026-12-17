// =====================================================================================
//  Automatic newspaper layout engine
//  - Real text measurement (canvas measureText via textLayout.js), no estimates
//  - Column grid "skyline" packing: each column tracks a top (filled to) and a floor
//    (limit set by page bottom / advertisements). Articles are placed on the highest,
//    left-most "shelf" (run of columns with equal top+floor) so nothing overlaps.
//  - Article blocks: kicker, headline (auto-fitted), subheadline, byline, featured image,
//    caption and body text flowed across N columns with balanced column heights.
//  - Articles that do not fit are split at exact line boundaries with "Continued on
//    Page N" / "Continued from Page N" jump lines, and new pages are created as needed.
//  - Advertisements reserve their area first so news never overlaps them.
// =====================================================================================
import { computeGeometry, mergeSettings } from './pageSizes.js';
import { layoutParagraphs, sliceLines, fontString } from './textLayout.js';
import { htmlToParagraphs, textToParagraphs } from './richText.js';
import { createText, createImage, createShape, createAd, uid, TEXT_PRESETS } from './elements.js';
import { buildPageChrome } from './headers.js';
import { fillTeasers } from './mastheadBuilder.js';
import { articlePageMap } from './elements.js';

const GAP = 10; // vertical gap between stacked blocks (px)
const HEAD_BASE = { 1: 40, 2: 30, 3: 23, 4: 18, 5: 15 };
const MIN_BODY_LINES = 4;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hasIndic = (s) => /[ಀ-೿ऀ-ॿ]/.test(s || '');

function labelsFor(lang) {
  if (lang === 'kn') return { by: 'ವರದಿ: ', contOn: 'ಮುಂದುವರಿದಿದೆ ಪುಟ ', contFrom: 'ಪುಟ {n} ರಿಂದ ಮುಂದುವರಿದಿದೆ', photo: 'ಚಿತ್ರ: ' };
  if (lang === 'hi') return { by: 'रिपोर्ट: ', contOn: 'शेष पृष्ठ ', contFrom: 'पृष्ठ {n} से आगे', photo: 'फोटो: ' };
  return { by: 'By ', contOn: 'Continued on Page ', contFrom: 'Continued from Page {n}', photo: 'Photo: ' };
}

function articleLang(a) {
  if (a.language && a.language !== 'auto') return a.language;
  const t = `${a.headline || ''}${a.content_html || ''}`;
  if (/[ಀ-೿]/.test(t)) return 'kn';
  if (/[ऀ-ॿ]/.test(t)) return 'hi';
  return 'en';
}

// ------------------------------------------------------------------ context ----------
function makeContext({ measurer, settings, template, options }) {
  const cfg = template?.config || {};
  const s = mergeSettings({ ...settings, ...(cfg.columns ? { columns: cfg.columns } : {}) });
  const g = computeGeometry(s);
  const st = cfg.style || {};
  const style = {
    headlineFont: st.headlineFont || 'playfair',
    headlineItalic: !!st.headlineItalic,
    bodyFont: st.bodyFont || 'serif',
    bodySize: Number(st.bodySize || s.baseFontSize || 9.5),
    accent: st.accent || '#b91c1c',
    sectionTitle: st.sectionTitle || '',
    background: st.background || options.background || '#ffffff',
    headlineScale: Number(st.headlineScale || 1),
  };
  const startPage = Number(options.startPageNumber || 1);
  return {
    measurer, settings: s, g, cfg, style, options, startPage,
    pages: [], report: { articlesPlaced: 0, continuations: 0, adsPlaced: 0, warnings: [] },
  };
}

const pageNo = (ctx, idx) => ctx.startPage + idx;

// ------------------------------------------------------------------ chrome -----------
function buildChrome(ctx, isFront, pageNumber, section) {
  return buildPageChrome({
    measurer: ctx.measurer, settings: ctx.settings, isFront, pageNumber,
    sectionTitle: section || ctx.style.sectionTitle || 'NEWS', accent: ctx.style.accent,
  });
}

function openPage(ctx, { isFront = false, name } = {}) {
  const idx = ctx.pages.length;
  const chrome = buildChrome(ctx, isFront, pageNo(ctx, idx));
  const page = {
    name: name || (isFront ? 'Front Page' : `Page ${pageNo(ctx, idx)}`),
    isFront,
    section: ctx.style.sectionTitle || '',
    background: { color: ctx.style.background, image: null },
    elements: [...chrome.elements],
    templateSlug: ctx.options.templateSlug || null,
  };
  const state = {
    page, idx, top: chrome.top, bottom: chrome.bottom,
    cols: Array.from({ length: ctx.g.cols }, () => ({ top: chrome.top, floor: chrome.bottom })),
  };
  ctx.pages.push(page);
  return state;
}

// ------------------------------------------------------------------ shelves ----------
function findShelf(state, minH = 0) {
  const { cols } = state;
  let best = null;
  let i = 0;
  while (i < cols.length) {
    const c = cols[i];
    if (c.floor - c.top <= minH) { i++; continue; }
    let j = i + 1;
    while (j < cols.length && Math.abs(cols[j].top - c.top) < 0.5 && Math.abs(cols[j].floor - c.floor) < 0.5) j++;
    const shelf = { c0: i, span: j - i, top: c.top, floor: c.floor };
    if (!best || shelf.top < best.top - 0.5) best = shelf;
    i = j;
  }
  return best;
}

function occupy(state, c0, span, newTop) {
  for (let c = c0; c < c0 + span; c++) state.cols[c].top = Math.max(state.cols[c].top, newTop);
}
const closeShelf = (state, sh) => occupy(state, sh.c0, sh.span, sh.floor);

// ------------------------------------------------------------------ articles ---------
function prepareArticle(ctx, a) {
  const body = htmlToParagraphs(a.content_html || '');
  const paragraphs = body.length ? body : textToParagraphs(a.short_description || '');
  const lang = articleLang(a);
  return {
    article: a, lang, L: labelsFor(lang),
    priority: clamp(Number(a.priority) || 3, 1, 5),
    bodyParas: paragraphs,
    startLine: 0,
    isContinuation: false,
    fromPage: null,
    minPageIdx: 0,
    pendingJump: null,
  };
}

function bodyStyle(ctx) {
  const size = ctx.style.bodySize;
  return { ...TEXT_PRESETS.body, fontFamily: ctx.style.bodyFont, fontSize: size, indent: size * 1.1 };
}

function bodyLayout(ctx, item) {
  if (!item._layout) item._layout = layoutParagraphs(ctx.measurer, item.bodyParas, bodyStyle(ctx), ctx.g.colW);
  return item._layout;
}

function desiredSpan(ctx, item) {
  const C = ctx.g.cols;
  if (item.isContinuation) return Math.min(C, 2);
  const p = item.priority;
  const hasImg = !!item.article.featured_image;
  let d;
  if (p === 1) d = C <= 2 ? C : Math.max(2, Math.round(C * 0.67));
  else if (p === 2) d = C <= 2 ? C : Math.max(2, Math.round(C * 0.5));
  else if (p === 3) d = Math.min(C, hasImg ? 2 : 2);
  else d = Math.min(C, hasImg && p === 4 ? 2 : 1);
  // short stories should not be spread thin across many columns
  const nLines = bodyLayout(ctx, item).lines.length - item.startLine;
  const maxBySize = Math.max(1, Math.ceil(nLines / 9));
  if (!(hasImg && p <= 2)) d = Math.min(d, maxBySize);
  return clamp(d, 1, C);
}

function headlineSize(ctx, item, span) {
  const p = item.isContinuation ? 4 : item.priority;
  const ref = { 1: ctx.g.cols * 0.67, 2: ctx.g.cols * 0.5, 3: 2, 4: 1, 5: 1 }[p];
  const spanF = clamp(Math.sqrt(span / Math.max(1, ref)), 0.8, 1.3);
  const colF = clamp(ctx.g.colW / 160, 0.75, 1.25);
  return HEAD_BASE[p] * spanF * colF * ctx.style.headlineScale;
}

function measureText(ctx, role, paragraphs, props, width) {
  const el = createText(role, paragraphs, { ...props, width });
  const lay = layoutParagraphs(ctx.measurer, el.paragraphs, el, width);
  el.height = Math.ceil(lay.height + 1);
  return el;
}

/** Compose header (everything above body) for a block. Returns stack of elements with relative y. */
function composeHeader(ctx, item, span, variant) {
  const { g, style } = ctx;
  const a = item.article;
  const W = g.spanWidth(span);
  const stack = [];
  let y = 0;
  const push = (el, gapAfter) => {
    el.y = y;
    stack.push(el);
    y += el.height + gapAfter;
  };
  if (item.isContinuation) {
    push(measureText(ctx, 'jump', item.L.contFrom.replace('{n}', item.fromPage), { align: 'left' }, W), 1);
  } else if (a.category_name && variant.kicker !== false) {
    push(measureText(ctx, 'kicker', String(a.category_name).toUpperCase(), { color: a.category_color || style.accent }, W), 2);
  }
  // headline auto-fit
  let size = headlineSize(ctx, item, span) * (variant.headScale || 1);
  const maxLines = item.priority === 1 && !item.isContinuation ? 3 : 4;
  let head;
  for (let k = 0; k < 14; k++) {
    head = measureText(ctx, 'headline', a.headline || '', {
      fontFamily: style.headlineFont, fontSize: size, italic: style.headlineItalic,
      fontWeight: style.headlineFont === 'oswald' || style.headlineFont === 'sans' ? '700' : '700',
      lineHeight: hasIndic(a.headline) ? 1.3 : 1.08,
    }, W);
    const lines = Math.round((head.height - 1) / (size * head.lineHeight));
    if (lines <= maxLines || size <= 13) break;
    size *= 0.92;
  }
  push(head, 4);
  if (!item.isContinuation && a.subheadline && item.priority <= 3 && variant.sub !== false) {
    push(measureText(ctx, 'subheadline', a.subheadline, { fontSize: clamp(size * 0.42, 10, 17), fontFamily: style.bodyFont }, W), 4);
  }
  if (!item.isContinuation && a.author_name) {
    push(measureText(ctx, 'byline', `${item.L.by}${a.author_name}`, {}, W), 5);
  }
  const img = a.featured_image;
  if (!item.isContinuation && img && variant.image !== 'none') {
    const aspect = (img.width || 4) / (img.height || 3);
    const policyMax = ctx.cfg.imagePolicy === 'small' ? W * 0.5 : g.contentH * 0.42;
    let ih = clamp(W / aspect, W * 0.35, policyMax);
    if (variant.image === 'reduced') ih = Math.min(ih, Math.max(W * 0.38, ih * 0.6));
    if (variant.imageExtra) ih += variant.imageExtra;
    const imgEl = createImage(
      { id: img.id, url: img.url, original_url: img.original_url, width: img.width, height: img.height },
      { width: W, height: Math.round(ih), y },
    );
    stack.push(imgEl);
    y += imgEl.height + 3;
    const capRuns = [];
    if (a.image_caption) capRuns.push({ text: a.image_caption });
    if (a.image_credit) capRuns.push({ text: `${capRuns.length ? '  ' : ''}${item.L.photo}${a.image_credit}`, i: true });
    if (capRuns.length) push(measureText(ctx, 'caption', [{ runs: capRuns }], {}, W), 5);
    else y += 3;
  }
  return { stack, height: y, width: W };
}

function fillColumns(lines, start, span, limit, lastLimit) {
  const cols = [];
  let k = start;
  for (let c = 0; c < span; c++) {
    const lim = c === span - 1 ? lastLimit : limit;
    const from = k;
    while (k < lines.length && lines[k].top + lines[k].height - lines[from].top <= lim + 0.01) k++;
    const h = k > from ? lines[k - 1].top + lines[k - 1].height - lines[from].top : 0;
    cols.push({ from, to: k, h });
  }
  return { cols, next: k };
}

/**
 * Try to build a block for `item` in a span of columns with available height `availH`.
 * allowSplit: when false only complete placement is accepted.
 */
function buildBlock(ctx, item, span, availH, variant, allowSplit) {
  const header = composeHeader(ctx, item, span, variant);
  const lay = bodyLayout(ctx, item);
  const lines = lay.lines;
  const start = item.startLine;
  const remaining = lines.length - start;
  const bodyAvail = availH - header.height;
  if (remaining <= 0) {
    if (header.height > availH) return null;
    return { header, cols: [], next: lines.length, done: true, height: header.height, span };
  }
  const lh = lay.lineHeight;
  if (bodyAvail < lh * Math.min(MIN_BODY_LINES, remaining) - 0.01) return null;

  const all = fillColumns(lines, start, span, bodyAvail, bodyAvail);
  if (all.next >= lines.length) {
    // fits: balance columns -> smallest height that still holds every line
    let lo = lh * 0.5;
    let hi = bodyAvail;
    for (let it = 0; it < 28; it++) {
      const mid = (lo + hi) / 2;
      if (fillColumns(lines, start, span, mid, mid).next >= lines.length) hi = mid;
      else lo = mid;
    }
    const bal = fillColumns(lines, start, span, hi, hi);
    // avoid empty trailing columns for short texts
    const used = bal.cols.filter((c) => c.to > c.from);
    const maxH = Math.max(...used.map((c) => c.h));
    return { header, cols: bal.cols, next: lines.length, done: true, height: header.height + maxH, span };
  }
  if (!allowSplit || ctx.options.singlePage) return null;
  const jumpH = TEXT_PRESETS.jump.fontSize * TEXT_PRESETS.jump.lineHeight + 3;
  const part = fillColumns(lines, start, span, bodyAvail, bodyAvail - jumpH);
  const placed = part.next - start;
  if (placed < MIN_BODY_LINES) return null;
  if (lines.length - part.next < 2) return null; // nearly fits -> let caller shrink image instead
  const maxH = Math.max(...part.cols.map((c) => c.h), 0);
  return { header, cols: part.cols, next: part.next, done: false, height: header.height + Math.max(maxH, bodyAvail), span, jumpH };
}

function emitBlock(ctx, state, item, block, x, y) {
  const { g } = ctx;
  const groupId = uid('art');
  const a = item.article;
  const out = [];
  const tag = (el) => ({ ...el, articleId: a.id, groupId });
  for (const el of block.header.stack) out.push(tag({ ...el, x: x + el.x, y: y + el.y }));
  const lay = bodyLayout(ctx, item);
  const bs = bodyStyle(ctx);
  const bodyTop = y + block.header.height;
  // body columns form one threaded story: text re-flows between them (and around moved pictures)
  const used = block.cols.filter((col) => col.to > col.from);
  const full = used.length ? sliceLines(lay, used[0].from, used[used.length - 1].to) : null;
  const threadId = `${groupId}_body`;
  block.cols.forEach((col, c) => {
    if (col.to <= col.from) return;
    const slice = sliceLines(lay, col.from, col.to);
    out.push(tag(createText('body', slice.paragraphs, {
      ...bs, x: x + c * (g.colW + g.gutter), y: bodyTop, width: g.colW, height: col.h + 0.6,
      firstParaContinues: slice.firstParaContinues, lastParaContinues: slice.lastParaContinues,
      threadId, threadIndex: c, threadParagraphs: full.paragraphs,
      threadFirstParaContinues: full.firstParaContinues, threadLastParaContinues: full.lastParaContinues,
    })));
  });
  if (!block.done) {
    const lastX = x + (block.span - 1) * (g.colW + g.gutter);
    const jump = tag(createText('jump', `${item.L.contOn}…`, { x: lastX, y: y + block.height - block.jumpH + 1, width: g.colW, height: block.jumpH - 1 }));
    out.push(jump);
    item.pendingJump = jump;
  }
  state.page.elements.push(...out);
  return out;
}

function addSeparator(state, x, y, w) {
  state.page.elements.push(createShape('hline', { x, y, width: w, height: 2, strokeWidth: 0.6, stroke: '#4b5563', chrome: false }));
}

function placeOnShelf(ctx, state, item, block, shelf, queue, qIndex) {
  const { g } = ctx;
  const x = g.columnXs[shelf.c0];
  const y = shelf.top;
  state.placed = (state.placed || 0) + 1;
  emitBlock(ctx, state, item, block, x, y);
  // resolve the jump line of the previous part
  if (item.isContinuation && item.prevJump) {
    item.prevJump.paragraphs = textToParagraphs(`${item.L.contOn}${pageNo(ctx, state.idx)}`);
  }
  ctx.report.articlesPlaced += item.isContinuation ? 0 : 1;
  const bottom = y + block.height;
  if (bottom + GAP < shelf.floor - 4) {
    addSeparator(state, x, bottom + GAP / 2 - 1, g.spanWidth(block.span));
    occupy(state, shelf.c0, block.span, bottom + GAP);
  } else occupy(state, shelf.c0, block.span, shelf.floor);

  if (block.done) queue.splice(qIndex, 1);
  else {
    ctx.report.continuations++;
    const cont = {
      ...item, startLine: block.next, isContinuation: true, fromPage: pageNo(ctx, state.idx),
      minPageIdx: state.idx + 1, prevJump: item.pendingJump, pendingJump: null,
    };
    queue.splice(qIndex, 1, cont);
  }
}

const VARIANTS_FULL = [{ image: 'full' }, { image: 'reduced' }, { image: 'reduced', sub: false }];

function tryPlace(ctx, item, shelf, allowSplit) {
  const span = Math.min(desiredSpan(ctx, item), shelf.span);
  const avail = shelf.floor - shelf.top;
  const variants = [...VARIANTS_FULL];
  if (item.priority >= 3 || allowSplit === 'last') variants.push({ image: 'none', sub: false });
  for (const v of variants) {
    const b = buildBlock(ctx, item, span, avail, v, false);
    if (b) return b;
  }
  if (allowSplit) {
    for (const v of [{ image: 'full' }, { image: 'reduced' }, { image: 'none', sub: false }]) {
      const b = buildBlock(ctx, item, span, avail, v, true);
      if (b) return b;
    }
  }
  return null;
}

// ------------------------------------------------------------------ advertisements ---
function adRect(ctx, state, ad) {
  const { g } = ctx;
  const C = g.cols;
  const H = state.bottom - state.top;
  const t = ad.size_type;
  if (t === 'full') return { c0: 0, span: C, h: H };
  if (t === 'half') return { c0: 0, span: C, h: H / 2 };
  if (t === 'quarter') { const span = Math.ceil(C / 2); return { c0: C - span, span, h: H / 2 }; }
  if (t === 'banner-h') return { c0: 0, span: C, h: clamp(H * 0.12, 60, 200) };
  if (t === 'banner-v') { const span = C >= 8 ? 2 : 1; return { c0: C - span, span, h: H }; }
  if (t === 'classified') return { c0: 0, span: 1, h: H * 0.34 };
  const wPx = (Number(ad.width_mm) || 90) * (96 / 25.4);
  const span = clamp(Math.round((wPx + g.gutter) / (g.colW + g.gutter)), 1, C);
  return { c0: C - span, span, h: clamp((Number(ad.height_mm) || 60) * (96 / 25.4), 30, H) };
}

function adElement(ctx, ad, x, y, w, h) {
  return createAd(ad, { x, y, width: w, height: h });
}

/** Reserve an ad at the bottom of the page (news pages). */
function reserveAdBottom(ctx, state, ad) {
  const { g } = ctx;
  const r = adRect(ctx, state, ad);
  const minFloor = Math.min(...state.cols.slice(r.c0, r.c0 + r.span).map((c) => c.floor));
  const y = minFloor - r.h;
  if (y < state.top - 0.5) return false;
  state.page.elements.push(adElement(ctx, ad, g.columnXs[r.c0], y, g.spanWidth(r.span), r.h));
  for (let c = r.c0; c < r.c0 + r.span; c++) state.cols[c].floor = Math.max(state.cols[c].top, y - GAP);
  ctx.report.adsPlaced++;
  return true;
}

/** Place a group of classified ads stacked in one column with a heading. */
function reserveClassifieds(ctx, state, list) {
  const { g } = ctx;
  const H = state.bottom - state.top;
  const each = clamp(H * 0.11, 48, 140);
  const headH = 18;
  const total = headH + list.length * (each + 4);
  const colIdx = 0;
  const floor = state.cols[colIdx].floor;
  const y0 = Math.max(state.top, floor - total);
  const x = g.columnXs[colIdx];
  state.page.elements.push(createText('kicker', 'CLASSIFIEDS', { x, y: y0, width: g.colW, height: headH, fontSize: 11, align: 'center', background: '#111827', color: '#ffffff', padding: 3 }));
  let y = y0 + headH + 2;
  for (const ad of list) {
    if (y + each > floor + 0.5) break;
    state.page.elements.push(adElement(ctx, ad, x, y, g.colW, each));
    ctx.report.adsPlaced++;
    y += each + 4;
  }
  state.cols[colIdx].floor = Math.max(state.cols[colIdx].top, y0 - GAP);
}

function planAds(ctx, ads) {
  const list = (ads || []).filter((a) => a.status !== 'inactive');
  return {
    targeted: list.filter((a) => Number(a.target_page) > 0),
    full: list.filter((a) => !(Number(a.target_page) > 0) && a.size_type === 'full'),
    classifieds: list.filter((a) => !(Number(a.target_page) > 0) && a.size_type === 'classified'),
    regular: list.filter((a) => !(Number(a.target_page) > 0) && !['full', 'classified'].includes(a.size_type)),
  };
}

function applyAdsToPage(ctx, state, plan) {
  if (ctx.options.includeAds === false) return;
  const no = pageNo(ctx, state.idx);
  const mine = plan.targeted.filter((a) => Number(a.target_page) === no);
  plan.targeted = plan.targeted.filter((a) => Number(a.target_page) !== no);
  for (const ad of mine) {
    if (ad.size_type === 'classified') reserveClassifieds(ctx, state, [ad]);
    else reserveAdBottom(ctx, state, ad);
  }
  if (mine.length) return;
  if (state.page.isFront) {
    const i = plan.regular.findIndex((a) => a.size_type === 'banner-h');
    if (i >= 0 && reserveAdBottom(ctx, state, plan.regular[i])) plan.regular.splice(i, 1);
    return;
  }
  if (plan.regular.length) {
    const ad = plan.regular[0];
    if (reserveAdBottom(ctx, state, ad)) plan.regular.shift();
  }
  if (plan.classifieds.length) {
    reserveClassifieds(ctx, state, plan.classifieds);
    plan.classifieds = [];
  }
}

// ------------------------------------------------------------------ ads-only pages ---
function packAdPages(ctx, ads) {
  const { g } = ctx;
  const order = { full: 0, half: 1, 'banner-v': 2, quarter: 3, custom: 4, 'banner-h': 5, classified: 6 };
  const list = [...ads].sort((a, b) => (order[a.size_type] ?? 9) - (order[b.size_type] ?? 9));
  const states = [];
  const fresh = () => {
    if (ctx.options.singlePage && ctx.pages.length >= 1) return null;
    const st = openPage(ctx, { name: `Advertisements ${ctx.pages.length + 1}` });
    states.push(st);
    return st;
  };
  const rectFor = (st, ad) => adRect(ctx, st, ad.size_type === 'classified'
    ? { ...ad, size_type: 'custom', width_mm: 1, height_mm: ((st.bottom - st.top) * 0.2) / (96 / 25.4) } : ad);
  // bottom-up packing so a full-height ad and a half ad never collide
  const tryPut = (st, ad) => {
    const r = rectFor(st, ad);
    let best = null;
    for (let c0 = 0; c0 + r.span <= g.cols; c0++) {
      const top = Math.max(...st.cols.slice(c0, c0 + r.span).map((c) => c.top));
      // allow a 6% squeeze so e.g. a quarter fits under a half page ad despite the gap
      if (top + r.h * 0.94 <= st.bottom + 0.5 && (!best || top < best.top - 0.5 || (Math.abs(top - best.top) < 0.5 && c0 === g.cols - r.span))) best = { c0, top };
    }
    if (!best) return false;
    st.page.elements.push(adElement(ctx, ad, g.columnXs[best.c0], best.top, g.spanWidth(r.span), Math.min(r.h, st.bottom - best.top)));
    occupy(st, best.c0, r.span, best.top + r.h + GAP);
    ctx.report.adsPlaced++;
    return true;
  };
  for (const ad of list) {
    let ok = states.some((st) => tryPut(st, ad));
    if (!ok) { const st = fresh(); ok = st ? tryPut(st, ad) : false; }
    if (!ok) ctx.report.warnings.push(`Advertisement "${ad.name}" is larger than the page and was skipped.`);
  }
}

// ------------------------------------------------------------------ gallery ----------
function galleryPages(ctx, articles) {
  const { g } = ctx;
  const items = [];
  for (const a of articles) {
    const imgs = [a.featured_image, ...(a.additional_images || [])].filter(Boolean);
    imgs.forEach((img, i) => items.push({
      img, article: a,
      caption: (i === 0 ? a.image_caption : img.caption) || a.headline || '',
      credit: (i === 0 ? a.image_credit : img.credit) || '',
    }));
  }
  if (!items.length) {
    ctx.report.warnings.push('No images found in articles for the photo gallery.');
    openPage(ctx, { isFront: false, name: 'Photo Gallery' });
    return;
  }
  const capProps = { fontSize: 7.5 };
  let state = openPage(ctx, { name: 'Photo Gallery' });
  const W = g.contentW;
  const gap = g.gutter;
  const targetH = (state.bottom - state.top) / 3.3;
  let row = [];
  const flush = (isLast) => {
    if (!row.length) return;
    const aspects = row.map((r) => (r.img.width || 4) / (r.img.height || 3));
    const sumA = aspects.reduce((s, v) => s + v, 0);
    let h = (W - gap * (row.length - 1)) / sumA;
    if (isLast && h > targetH) h = targetH;
    const capH = 26;
    if (state.top + h + capH > state.bottom + 0.5) state = openPage(ctx, { name: 'Photo Gallery' });
    let x = g.contentX;
    row.forEach((r, i) => {
      const w = aspects[i] * h;
      const groupId = uid('gal');
      state.page.elements.push(createImage(
        { id: r.img.id, url: r.img.url, original_url: r.img.original_url, width: r.img.width, height: r.img.height },
        { x, y: state.top, width: w, height: h, articleId: r.article.id, groupId },
      ));
      const runs = [{ text: r.caption }];
      if (r.credit) runs.push({ text: `  ${labelsFor(articleLang(r.article)).photo}${r.credit}`, i: true });
      const cap = measureText(ctx, 'caption', [{ runs }], capProps, w);
      cap.height = Math.min(cap.height, capH - 2);
      state.page.elements.push({ ...cap, x, y: state.top + h + 3, articleId: r.article.id, groupId });
      x += w + gap;
    });
    state.top += h + capH + 6;
    row = [];
  };
  for (const it of items) {
    row.push(it);
    const sumA = row.reduce((s, r) => s + (r.img.width || 4) / (r.img.height || 3), 0);
    if (sumA * targetH + gap * (row.length - 1) >= W) flush(false);
  }
  flush(true);
}

// ------------------------------------------------------------------ template slots ---
/** Fill a rectangle of columns with following stories (no empty holes). */
function fillRect(ctx, state, queue, c0, span, top, floor) {
  for (let guard = 0; guard < 10 && floor - top >= 90; guard++) {
    const sub = { c0, span, top, floor };
    const eligible = queue.map((it, i) => ({ it, i })).filter((x) => x.it.minPageIdx <= state.idx);
    let chosen = null;
    for (const cand of eligible.slice(0, 10)) {
      const b = tryPlace(ctx, cand.it, sub, false);
      if (b) { chosen = { ...cand, b }; break; }
    }
    if (!chosen && eligible.length && !ctx.options.singlePage) {
      const b = tryPlace(ctx, eligible[0].it, sub, 'last');
      if (b) chosen = { ...eligible[0], b };
    }
    if (!chosen) break;
    placeOnShelf(ctx, state, chosen.it, chosen.b, sub, queue, chosen.i);
    top = Math.max(...state.cols.slice(c0, c0 + span).map((c) => c.top));
  }
}

// ---- advertisement slots ---------------------------------------------------------
const AD_ASPECT = { full: 0.7, half: 2, quarter: 1, 'banner-h': 6, 'banner-v': 0.25, classified: 1.6 };
function adAspect(ad) {
  if (ad.image_width && ad.image_height) return ad.image_width / ad.image_height;
  if (ad.size_type === 'custom' && ad.width_mm && ad.height_mm) return ad.width_mm / ad.height_mm;
  return AD_ASPECT[ad.size_type] || 1;
}
function pickAdForSlot(ctx, role, w, h) {
  const plan = ctx.adPlan;
  if (!plan || ctx.options.includeAds === false) return null;
  if (role === 'classified') return plan.classifieds.shift() || null;
  if (role === 'fullAd' && plan.full.length) return plan.full.shift();
  const pool = [...plan.regular.map((a) => ['regular', a]), ...plan.full.map((a) => ['full', a])];
  if (!pool.length) return null;
  const target = w / h;
  pool.sort((x, y) => Math.abs(Math.log(adAspect(x[1]) / target)) - Math.abs(Math.log(adAspect(y[1]) / target)));
  const [list, ad] = pool[0];
  plan[list] = plan[list].filter((a) => a !== ad);
  return ad;
}
function adSlot(ctx, state, role, x, y, w, h) {
  const ad = pickAdForSlot(ctx, role, w, h);
  if (ad) {
    state.page.elements.push(adElement(ctx, ad, x, y, w, h));
    ctx.report.adsPlaced++;
    return;
  }
  // empty, clearly marked frame for an ad that will be placed by hand
  state.page.elements.push(createShape('box', { x, y, width: w, height: h, fill: '#fefce8', stroke: '#ca8a04', strokeWidth: 1, dash: true, placeholder: true }));
  state.page.elements.push(createText('label', role === 'classified' ? 'CLASSIFIED AD' : 'ADVERTISEMENT SPACE', {
    x, y: y + h / 2 - 9, width: w, height: 18, align: 'center', fontFamily: 'sans', fontWeight: '700', fontSize: 9, letterSpacing: 1.5, color: '#a16207', placeholder: true,
  }));
}

// ---- briefs -------------------------------------------------------------------------
function briefCandidates(ctx, state, queue) {
  // briefs are for minor items: priority 4–5, or short priority-3 stories
  return queue
    .map((it, i) => ({ it, i }))
    .filter((x) => x.it.minPageIdx <= state.idx && !x.it.isContinuation)
    .filter((x) => x.it.priority >= 4 || (x.it.priority === 3 && bodyLayout(ctx, x.it).lines.length <= 14))
    .sort((a, b) => b.it.priority - a.it.priority || bodyLayout(ctx, a.it).lines.length - bodyLayout(ctx, b.it).lines.length);
}

/** Build one brief (headline + short text cut to maxH). Returns { els, height } or null. */
function buildBrief(ctx, item, x, y, w, maxH) {
  const a = item.article;
  const head = measureText(ctx, 'headline', a.headline || '', { fontFamily: ctx.style.headlineFont, fontSize: 11, lineHeight: /[ऀ-ॿಀ-೿]/.test(a.headline) ? 1.3 : 1.15, fontWeight: '700' }, w);
  if (head.height + 24 > maxH) return null;
  const source = a.short_description ? textToParagraphs(a.short_description) : item.bodyParas.slice(0, 1);
  const st = { ...bodyStyle(ctx), indent: 0, fontSize: ctx.style.bodySize * 0.95 };
  const lay = layoutParagraphs(ctx.measurer, source, st, w);
  const maxLines = Math.max(2, Math.min(7, Math.floor((maxH - head.height - 3) / lay.lineHeight)));
  const n = Math.min(lay.lines.length, maxLines);
  if (n < 2 && lay.lines.length >= 2) return null;
  const slice = sliceLines(lay, 0, n);
  const body = createText('body', slice.paragraphs, { ...st, width: w, height: n * lay.lineHeight + 0.6, lastParaContinues: false });
  const groupId = uid('brf');
  const els = [
    { ...head, x, y, articleId: a.id, groupId },
    { ...body, x, y: y + head.height + 2, articleId: a.id, groupId },
  ];
  return { els, height: head.height + 2 + body.height };
}

function consume(ctx, queue, item) {
  const i = queue.indexOf(item);
  if (i >= 0) queue.splice(i, 1);
  ctx.report.articlesPlaced++;
}

function briefsColumn(ctx, state, queue, c0, span, y0, y1) {
  const { g } = ctx;
  const x = g.columnXs[c0];
  const w = g.spanWidth(span);
  state.page.elements.push(createText('kicker', 'IN BRIEF', { x, y: y0, width: w, height: 18, fontSize: 10, align: 'center', background: ctx.style.accent, color: '#ffffff', padding: 3, letterSpacing: 1.5 }));
  let y = y0 + 24;
  let count = 0;
  for (const { it } of briefCandidates(ctx, state, queue)) {
    if (y1 - y < 50 || count >= 8) break;
    const b = buildBrief(ctx, it, x, y, w, Math.min(y1 - y, 150));
    if (!b) continue;
    state.page.elements.push(...b.els);
    consume(ctx, queue, it);
    count++;
    y += b.height + 5;
    if (y1 - y > 40) state.page.elements.push(createShape('hline', { x, y: y - 1, width: w, height: 2, strokeWidth: 0.5, stroke: '#9ca3af' }));
    y += 5;
  }
  if (y1 - y >= 90) fillRect(ctx, state, queue, c0, span, y, y1);
}

function briefsStrip(ctx, state, queue, c0, span, y0, y1) {
  const { g } = ctx;
  const h = y1 - y0;
  const headCols = 1;
  const hx = g.columnXs[c0];
  state.page.elements.push(createShape('rect', { x: hx, y: y0, width: g.spanWidth(headCols), height: h, fill: ctx.style.accent, stroke: '', strokeWidth: 0 }));
  state.page.elements.push(createText('kicker', 'NEWS IN BRIEF', { x: hx + 4, y: y0, width: g.spanWidth(headCols) - 8, height: h, fontFamily: 'oswald', fontSize: 15, lineHeight: 1.1, align: 'center', verticalAlign: 'middle', color: '#ffffff', letterSpacing: 1 }));
  const cands = briefCandidates(ctx, state, queue);
  let ci = 0;
  for (let c = c0 + headCols; c < c0 + span; c++) {
    const x = g.columnXs[c];
    let placed = null;
    while (ci < cands.length && !placed) {
      const b = buildBrief(ctx, cands[ci].it, x, y0, g.colW, h);
      if (b) placed = { b, it: cands[ci].it };
      ci++;
    }
    if (!placed) break;
    state.page.elements.push(...placed.b.els);
    consume(ctx, queue, placed.it);
    if (c < c0 + span - 1) state.page.elements.push(createShape('vline', { x: x + g.colW + g.gutter / 2 - 1, y: y0, width: 2, height: h, strokeWidth: 0.5, stroke: '#9ca3af' }));
  }
}

/** Framed info box (rashifal, rates …): filled from an article in slot.category if there is one. */
function infoBox(ctx, state, queue, slot, x, y, w, h) {
  const accent = ctx.style.accent;
  state.page.elements.push(createShape('box', { x, y, width: w, height: h, fill: '#fffbeb', stroke: accent, strokeWidth: 1 }));
  state.page.elements.push(createText('kicker', slot.title || 'INFORMATION', { x, y, width: w, height: 20, fontSize: 10.5, align: 'center', verticalAlign: 'middle', background: accent, color: '#ffffff', letterSpacing: 1.5 }));
  const qi = queue.findIndex((it) => it.minPageIdx <= state.idx && slot.category && it.article.category_slug === slot.category);
  const st = { ...bodyStyle(ctx), indent: 0, align: 'left', paraSpacing: 3 };
  if (qi >= 0) {
    const it = queue[qi];
    const lay = layoutParagraphs(ctx.measurer, it.bodyParas, st, w - 12);
    const n = Math.min(lay.lines.length, Math.floor((h - 30) / lay.lineHeight));
    const slice = sliceLines(lay, 0, n);
    state.page.elements.push({ ...createText('body', slice.paragraphs, { ...st, x: x + 6, y: y + 25, width: w - 12, height: h - 30 }), articleId: it.article.id });
    consume(ctx, queue, it);
  } else {
    // editable empty frame inside the box (double-click in the editor to type)
    state.page.elements.push(createText('body', [], { ...st, x: x + 6, y: y + 25, width: w - 12, height: h - 30, placeholder: true }));
  }
}

function fillTemplatePage(ctx, state, queue, slots) {
  const { g } = ctx;
  const C = g.cols;
  const H = state.bottom - state.top;
  for (const slot of slots) {
    const role = slot.role || 'story';
    const c0 = clamp(Math.round(slot.x0 * C), 0, C - 1);
    const c1 = clamp(Math.round(slot.x1 * C), c0 + 1, C);
    const span = c1 - c0;
    const y0 = state.top + slot.y0 * H;
    let y1 = state.top + slot.y1 * H;
    y1 = Math.min(y1, ...state.cols.slice(c0, c1).map((c) => c.floor));
    const isBottom = slot.y1 >= 0.999;
    const avail = y1 - y0 - (isBottom ? 0 : GAP);
    if (avail < 40) continue;
    const x = g.columnXs[c0];
    const w = g.spanWidth(span);

    if (role === 'ad' || role === 'fullAd' || role === 'classified') { adSlot(ctx, state, role, x, y0, w, avail); continue; }
    if (role === 'briefs') { briefsColumn(ctx, state, queue, c0, span, y0, y0 + avail); continue; }
    if (role === 'nib') { briefsStrip(ctx, state, queue, c0, span, y0, y0 + avail); continue; }
    if (role === 'box') { infoBox(ctx, state, queue, slot, x, y0, w, avail); continue; }

    // story / lead / photo
    const eligible = queue.filter((it) => it.minPageIdx <= state.idx);
    if (!eligible.length) continue;
    let order = eligible;
    if (role === 'photo') order = [...eligible.filter((it) => it.article.featured_image), ...eligible.filter((it) => !it.article.featured_image)];
    let block = null;
    let item = null;
    for (const cand of order.slice(0, ctx.options.singlePage ? 10 : 1)) {
      item = cand;
      const wantsImage = !!cand.article.featured_image && (cand.priority <= 2 || role === 'photo');
      const fullVariants = wantsImage ? [{ image: 'full' }, { image: 'reduced' }] : [{ image: 'full' }, { image: 'reduced' }, { image: 'none', sub: false }];
      for (const v of fullVariants) {
        block = buildBlock(ctx, cand, span, avail, v, false);
        if (block) {
          const left = avail - block.height;
          const growLimit = role === 'photo' ? avail : avail * 0.35;
          if (v.image !== 'none' && cand.article.featured_image && left > 8 && left < growLimit) {
            const grown = buildBlock(ctx, cand, span, avail, { ...v, imageExtra: left - 2 }, false);
            if (grown) block = grown;
          }
          break;
        }
      }
      if (!block) {
        for (const v of [{ image: 'full' }, { image: 'reduced' }, { image: 'none' }]) {
          block = buildBlock(ctx, cand, span, avail, v, true);
          if (block) break;
        }
      }
      if (!block && wantsImage) block = buildBlock(ctx, cand, span, avail, { image: 'none', sub: false }, false);
      if (block) break;
    }
    if (!block) continue;
    const qi = queue.indexOf(item);
    const shelf = { c0, span, top: y0, floor: y0 + avail + (isBottom ? 0 : GAP) };
    placeOnShelf(ctx, state, item, { ...block, height: block.done ? block.height : avail }, shelf, queue, qi);
    // leftover space inside the slot (excluding the gap to the next slot)
    fillRect(ctx, state, queue, c0, span, Math.max(...state.cols.slice(c0, c1).map((c) => c.top)), y0 + avail);
  }
  // decorations from custom templates
  for (const d of ctx.cfg.decorations || []) state.page.elements.push({ ...d, id: uid() });
  for (const c of state.cols) c.top = c.floor; // template page complete
}

// ------------------------------------------------------------------ main entry -------
/**
 * @param {object} p
 * @param {object} p.measurer  createMeasurer(ctx2d)
 * @param {object} p.settings  project settings (page size, margins, columns ...)
 * @param {object} [p.template] { slug, config }
 * @param {Array}  p.articles  articles with featured_image {id,url,original_url,width,height}
 * @param {Array}  [p.ads]
 * @param {'auto'|'template'|'custom'} p.mode
 */
export function generateLayout({ measurer, settings, template = null, articles = [], ads = [], mode = 'auto', options = {} }) {
  const ctx = makeContext({ measurer, settings, template, options: { ...options, templateSlug: template?.slug } });
  ctx.articles = articles;
  const cfg = ctx.cfg;
  const frontPage = options.frontPage ?? (!!cfg.front || !template);

  if (mode === 'custom') {
    const n = clamp(Number(options.pageCount) || 1, 1, 64);
    for (let i = 0; i < n; i++) openPage(ctx, { isFront: frontPage && i === 0 });
    return finish(ctx);
  }

  let list = [...articles];
  if (cfg.categories?.length) {
    const filtered = list.filter((a) => cfg.categories.includes(a.category_slug));
    if (filtered.length) list = filtered;
    else ctx.report.warnings.push(`No articles in categories (${cfg.categories.join(', ')}); using all articles.`);
  }
  list.sort((a, b) => (Number(a.priority) || 3) - (Number(b.priority) || 3) || (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.id - b.id);

  if (cfg.mode === 'gallery') { galleryPages(ctx, list); return finish(ctx); }
  if (cfg.mode === 'ads') {
    packAdPages(ctx, ads.filter((a) => a.status !== 'inactive'));
    if (!ctx.pages.length) { ctx.report.warnings.push('No advertisements to place.'); openPage(ctx, {}); }
    return finish(ctx);
  }

  const plan = planAds(ctx, ads);
  const queue = list.map((a) => prepareArticle(ctx, a));
  const maxPages = clamp(Number(options.maxPages) || 48, 1, 200);

  ctx.adPlan = plan;
  let state = openPage(ctx, { isFront: frontPage });
  // a template page is laid out exactly as designed: ads only where the template puts them
  const isTemplatePage = mode === 'template' && cfg.slots?.length;
  if (!isTemplatePage) applyAdsToPage(ctx, state, plan);
  if (mode === 'template' && cfg.slots?.length) fillTemplatePage(ctx, state, queue, cfg.slots);

  let guard = 0;
  while (queue.length && guard++ < 5000) {
    const shelf = findShelf(state, 0);
    if (!shelf && !state.placed && state.idx > 0) {
      const bad = queue.findIndex((it) => it.minPageIdx <= state.idx);
      if (bad >= 0) {
        ctx.report.warnings.push(`"${queue[bad].article.headline}" could not fit on an empty page and was skipped.`);
        queue.splice(bad, 1);
        state.cols.forEach((c) => { c.top = state.top; });
        continue;
      }
    }
    if (!shelf) {
      if (ctx.pages.length >= maxPages) {
        ctx.report.warnings.push(ctx.options.singlePage
          ? `${queue.length} story(ies) did not fit on this page — they stay available for other pages.`
          : `Stopped at the ${maxPages}-page limit; ${queue.length} article(s) not placed.`);
        break;
      }
      state = openPage(ctx, {});
      applyAdsToPage(ctx, state, plan);
      continue;
    }
    const eligible = queue.map((it, i) => ({ it, i })).filter((x) => x.it.minPageIdx <= state.idx);
    if (!eligible.length) { closeShelf(state, shelf); continue; }
    const avail = shelf.floor - shelf.top;
    const big = avail >= (state.bottom - state.top) * 0.3;
    let chosen = null;
    const first = eligible[0];
    let b = tryPlace(ctx, first.it, shelf, false);
    if (b) chosen = { ...first, b };
    if (!chosen && big && (first.it.priority <= 2 || first.it.isContinuation)) {
      b = tryPlace(ctx, first.it, shelf, true);
      if (b) chosen = { ...first, b };
    }
    if (!chosen) {
      for (const cand of eligible.slice(1, 7)) {
        b = tryPlace(ctx, cand.it, shelf, false);
        if (b) { chosen = { ...cand, b }; break; }
      }
    }
    if (!chosen) {
      b = tryPlace(ctx, first.it, shelf, 'last');
      if (b) chosen = { ...first, b };
    }
    if (!chosen) { closeShelf(state, shelf); continue; }
    placeOnShelf(ctx, state, chosen.it, chosen.b, shelf, queue, chosen.i);
  }

  // remaining ads: full-page ads, leftovers and targeted ads beyond the last page
  const leftovers = [...plan.full, ...plan.regular, ...plan.classifieds, ...plan.targeted];
  if (ctx.options.includeAds !== false && leftovers.length && !ctx.options.singlePage) packAdPages(ctx, leftovers);
  return finish(ctx);
}

function finish(ctx) {
  // inner pages without a template section get the most common category of their stories
  const byId = new Map((ctx.articles || []).map((a) => [a.id, a]));
  ctx.pages.forEach((p, i) => {
    if (p.isFront || p.section) return;
    const counts = new Map();
    for (const e of p.elements) {
      if (e.chrome || !e.articleId || e.role !== 'headline') continue;
      const name = byId.get(e.articleId)?.category_name;
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    }
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    p.section = best ? String(best[0]).toUpperCase() : (p.name.startsWith('Advertisements') ? 'ADVERTISEMENTS' : 'NEWS');
    const ch = buildChrome(ctx, false, pageNo(ctx, i), p.section);
    p.elements = [...ch.elements, ...p.elements.filter((e) => !e.chrome)];
  });
  // front-page headline teasers point at the pages the stories were placed on
  const pages = fillTeasers(ctx.pages, ctx.articles || [], articlePageMap(ctx.pages));
  return {
    pages: pages.map((p, i) => ({ ...p, page_number: i + 1 })),
    settings: ctx.settings,
    report: { ...ctx.report, pages: ctx.pages.length },
  };
}

/** Editor helper: lay out one article as a block at (x, y) spanning `span` columns. */
export function buildArticleBlockAt({ measurer, settings, article, x, y, span = 2, maxHeight, style = {} }) {
  const ctx = makeContext({ measurer, settings, template: { config: { style } }, options: {} });
  const item = prepareArticle(ctx, article);
  const sp = clamp(span, 1, ctx.g.cols);
  const avail = maxHeight ?? ctx.g.contentY + ctx.g.contentH - y;
  let block = null;
  for (const v of [{ image: 'full' }, { image: 'reduced' }, { image: 'none' }]) {
    block = buildBlock(ctx, item, sp, avail, v, false);
    if (block) break;
  }
  let truncated = 0;
  if (!block) {
    block = buildBlock(ctx, item, sp, avail, { image: 'reduced' }, true) || buildBlock(ctx, item, sp, avail, { image: 'none' }, true);
    if (!block) return { elements: [], truncatedLines: bodyLayout(ctx, item).lines.length };
    truncated = bodyLayout(ctx, item).lines.length - block.next;
  }
  const state = { page: { elements: [] }, idx: 0 };
  emitBlock(ctx, state, item, block, x, y);
  const els = state.page.elements.filter((e) => e.role !== 'jump');
  return { elements: els, truncatedLines: truncated, height: block.height };
}
