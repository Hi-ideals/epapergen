// Element model + factories shared by editor, engine and print renderer.
import { textToParagraphs } from './richText.js';
import { layoutParagraphs } from './textLayout.js';

let counter = 0;
export const uid = (prefix = 'el') =>
  `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const base = (o) => ({
  id: uid(),
  x: 0, y: 0, width: 100, height: 40, rotation: 0,
  locked: false, visible: true, opacity: 1,
  name: '', articleId: null, groupId: null,
  background: '', border: { width: 0, color: '#111111' }, padding: 0,
  ...o,
});

export const TEXT_PRESETS = {
  headline: { fontFamily: 'playfair', fontSize: 34, fontWeight: '700', lineHeight: 1.08, align: 'left', color: '#111111' },
  subheadline: { fontFamily: 'serif', fontSize: 15, fontWeight: '400', italic: true, lineHeight: 1.2, align: 'left', color: '#333333' },
  kicker: { fontFamily: 'oswald', fontSize: 10, fontWeight: '700', lineHeight: 1.2, letterSpacing: 1, align: 'left', color: '#b91c1c' },
  body: { fontFamily: 'serif', fontSize: 9.5, fontWeight: '400', lineHeight: 1.32, align: 'justify', indent: 10, paraSpacing: 0, color: '#1a1a1a' },
  byline: { fontFamily: 'sans', fontSize: 8, fontWeight: '700', lineHeight: 1.3, letterSpacing: 0.4, align: 'left', color: '#444444' },
  caption: { fontFamily: 'sans', fontSize: 7.5, fontWeight: '400', italic: false, lineHeight: 1.25, align: 'left', color: '#333333' },
  credit: { fontFamily: 'sans', fontSize: 6.5, fontWeight: '400', lineHeight: 1.2, align: 'right', color: '#666666' },
  quote: { fontFamily: 'playfair', fontSize: 18, fontWeight: '400', italic: true, lineHeight: 1.2, align: 'center', color: '#1e3a8a' },
  label: { fontFamily: 'sans', fontSize: 9, fontWeight: '400', lineHeight: 1.2, align: 'left', color: '#111111' },
  jump: { fontFamily: 'sans', fontSize: 7.5, fontWeight: '700', italic: true, lineHeight: 1.3, align: 'right', color: '#1e3a8a' },
  masthead: { fontFamily: 'blackletter', fontSize: 64, fontWeight: '400', lineHeight: 1, align: 'center', color: '#111111' },
  pageNumber: { fontFamily: 'sans', fontSize: 8, fontWeight: '700', lineHeight: 1.2, align: 'center', color: '#333333' },
};

export function createText(role, text, o = {}) {
  const preset = TEXT_PRESETS[role] || TEXT_PRESETS.label;
  return base({
    type: 'text', role,
    paragraphs: Array.isArray(text) ? text : textToParagraphs(text),
    fontFamily: 'serif', fontSize: 12, fontWeight: '400', italic: false,
    color: '#111111', align: 'left', lineHeight: 1.25, letterSpacing: 0,
    indent: 0, paraSpacing: 0, verticalAlign: 'top',
    firstParaContinues: false, lastParaContinues: false,
    ...preset,
    ...o,
  });
}

export function createImage(media, o = {}) {
  return base({
    type: 'image',
    mediaId: media?.id ?? null,
    src: media?.url || media?.src || '',
    printSrc: media?.original_url || media?.url || media?.src || '',
    naturalWidth: media?.width || 1200,
    naturalHeight: media?.height || 800,
    crop: { scale: 1, offsetX: 0.5, offsetY: 0.5 },
    fit: 'cover',
    cornerRadius: 0,
    ...o,
  });
}

export function createShape(shape, o = {}) {
  const defaults = {
    rect: { width: 160, height: 100, fill: '#e5e7eb', stroke: '#111111', strokeWidth: 0 },
    roundRect: { width: 160, height: 100, fill: '#dbeafe', stroke: '#1e3a8a', strokeWidth: 1, cornerRadius: 10 },
    ellipse: { width: 120, height: 120, fill: '#fee2e2', stroke: '#b91c1c', strokeWidth: 1 },
    hline: { width: 300, height: 4, fill: '', stroke: '#111111', strokeWidth: 1 },
    vline: { width: 4, height: 300, fill: '', stroke: '#111111', strokeWidth: 0.75 },
    thickRule: { width: 300, height: 6, fill: '', stroke: '#111111', strokeWidth: 3 },
    doubleRule: { width: 300, height: 6, fill: '', stroke: '#111111', strokeWidth: 0.75 },
    box: { width: 200, height: 150, fill: '', stroke: '#111111', strokeWidth: 1 },
  }[shape] || {};
  return base({ type: 'shape', shape, cornerRadius: 0, dash: false, ...defaults, ...o });
}

export function createAd(ad, o = {}) {
  return base({
    type: 'ad',
    adId: ad?.id ?? null,
    sizeType: ad?.size_type || 'custom',
    src: ad?.image_url || '',
    printSrc: ad?.image_original_url || ad?.image_url || '',
    naturalWidth: ad?.image_width || 0,
    naturalHeight: ad?.image_height || 0,
    design: {
      background: '#fff7ed', textColor: '#111111', accent: '#b91c1c',
      title: ad?.name || 'Advertisement', body: '', contact: '', ...(ad?.design || {}),
    },
    border: { width: 1, color: '#111111' },
    ...o,
  });
}

/** Compute the image source rect for cover/contain + crop (zoom + focal offset). */
export function imageCropRect(el) {
  const nw = Number(el.naturalWidth) || 1;
  const nh = Number(el.naturalHeight) || 1;
  const fw = Math.max(1, el.width - (el.padding || 0) * 2);
  const fh = Math.max(1, el.height - (el.padding || 0) * 2);
  const crop = el.crop || { scale: 1, offsetX: 0.5, offsetY: 0.5 };
  if (el.fit === 'contain') {
    const s = Math.min(fw / nw, fh / nh);
    const dw = nw * s;
    const dh = nh * s;
    return { sx: 0, sy: 0, sw: nw, sh: nh, dx: (fw - dw) / 2, dy: (fh - dh) / 2, dw, dh };
  }
  const fa = fw / fh;
  let sw, sh;
  if (nw / nh > fa) { sh = nh; sw = nh * fa; } else { sw = nw; sh = nw / fa; }
  const scale = Math.max(1, Number(crop.scale) || 1);
  sw /= scale;
  sh /= scale;
  const sx = (nw - sw) * Math.min(1, Math.max(0, crop.offsetX ?? 0.5));
  const sy = (nh - sh) * Math.min(1, Math.max(0, crop.offsetY ?? 0.5));
  return { sx, sy, sw, sh, dx: 0, dy: 0, dw: fw, dh: fh };
}

/** Inner text boxes for a designed (non-image) advertisement. Rendered as text elements. */
export function adTextElements(el, measurer) {
  const out = adTextElementsRaw(el);
  if (!measurer) return out;
  // shrink text until it fits its box (titles, body, contact)
  return out.map((t) => {
    if (t.id.endsWith('_lbl')) return t;
    let size = t.fontSize;
    for (let k = 0; k < 30 && size > 5; k++) {
      const lay = layoutParagraphs(measurer, t.paragraphs, { ...t, fontSize: size }, t.width);
      if (lay.height <= t.height + 0.5) break;
      size *= 0.92;
    }
    return { ...t, fontSize: size };
  });
}

function adTextElementsRaw(el) {
  const d = el.design || {};
  const pad = Math.max(6, Math.min(el.width, el.height) * 0.06);
  const w = el.width - pad * 2;
  const label = {
    id: `${el.id}_lbl`, type: 'text', x: 0, y: 0, width: el.width, height: 10, padding: 0,
    paragraphs: [{ runs: [{ text: 'ADVERTISEMENT' }] }],
    fontFamily: 'sans', fontSize: 5.5, fontWeight: '400', align: 'right', color: '#6b7280', lineHeight: 1.2, letterSpacing: 0.6,
  };
  if (el.src) return [label];
  const small = el.height < 90;
  const titleSize = Math.max(10, Math.min(el.height * (small ? 0.42 : 0.16), el.width * 0.11, 60));
  const bodySize = Math.max(7, Math.min(titleSize * 0.42, 16));
  const title = {
    id: `${el.id}_t`, type: 'text', x: pad, y: pad + 4, width: w, height: el.height * (small ? 0.6 : 0.4), padding: 0,
    paragraphs: textToParagraphs(d.title || ''), fontFamily: d.titleFont || 'oswald', fontSize: titleSize, fontWeight: '700',
    align: 'center', color: d.accent || '#b91c1c', lineHeight: 1.05, verticalAlign: small ? 'middle' : 'bottom',
  };
  const body = {
    id: `${el.id}_b`, type: 'text', x: pad, y: pad + el.height * 0.42, width: w, height: el.height * 0.38, padding: 0,
    paragraphs: textToParagraphs(d.body || ''), fontFamily: d.bodyFont || 'sans', fontSize: bodySize, fontWeight: '400',
    align: 'center', color: d.textColor || '#111111', lineHeight: 1.25,
  };
  const contact = {
    id: `${el.id}_c`, type: 'text', x: pad, y: el.height - pad - bodySize * 1.5, width: w, height: bodySize * 1.6, padding: 0,
    paragraphs: textToParagraphs(d.contact || ''), fontFamily: 'sans', fontSize: bodySize * 0.95, fontWeight: '700',
    align: 'center', color: d.textColor || '#111111', lineHeight: 1.2,
  };
  if (small) return [label, { ...title, height: el.height - pad * 2, y: pad, verticalAlign: 'middle', paragraphs: textToParagraphs([d.title, d.contact].filter(Boolean).join('  •  ')) }];
  return [label, title, body, contact];
}

export function pageVars(project, pageIndex, pageCount, articlePages = null) {
  const s = project?.settings || {};
  const date = s.issueDate ? new Date(s.issueDate) : new Date();
  const lang = s.language === 'kn' ? 'kn-IN' : s.language === 'hi' ? 'hi-IN' : 'en-IN';
  const fmt = (o) => { try { return date.toLocaleDateString(lang, o); } catch { return date.toDateString(); } };
  return {
    page: pageIndex + 1, page2: String(pageIndex + 1).padStart(2, '0'), pages: pageCount,
    date: fmt({ weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    day: date.getDate(), weekday: fmt({ weekday: 'long' }), month: fmt({ month: 'long' }), year: date.getFullYear(),
    paper: s.newspaperName || '', edition: s.edition || '', price: s.price || '', tagline: s.tagline || '',
    website: s.masthead?.data?.website || '',
    artpage: articlePages || {},
  };
}

/** articleId -> page number (1-based) of the first page where the article appears. */
export function articlePageMap(pages) {
  const map = {};
  (pages || []).forEach((p, i) => {
    for (const e of p.elements || []) {
      if (e.articleId && !e.chrome && map[e.articleId] === undefined) map[e.articleId] = i + 1;
    }
  });
  return map;
}

// ------------------------------------------------------------------ gradients ------
// Gradient spec used everywhere: { colors: ['#hex', '#hex', ...], angle: degrees }
// angle uses CSS semantics (0 = to top, 90 = to right) so editor and PDF match.
export const hasGradient = (g) => !!g && Array.isArray(g.colors) && g.colors.filter(Boolean).length >= 2;

export function gradientLine(w, h, angle = 90) {
  const a = (Number(angle) * Math.PI) / 180;
  const dx = Math.sin(a);
  const dy = -Math.cos(a);
  const len = Math.abs(w * dx) + Math.abs(h * dy);
  const cx = w / 2;
  const cy = h / 2;
  return { x1: cx - (dx * len) / 2, y1: cy - (dy * len) / 2, x2: cx + (dx * len) / 2, y2: cy + (dy * len) / 2 };
}

export function gradientStops(g) {
  const cs = (g?.colors || []).filter(Boolean);
  return cs.map((c, i) => [cs.length === 1 ? 0 : i / (cs.length - 1), c]);
}

export const cssGradient = (g) => `linear-gradient(${Number(g.angle ?? 90)}deg, ${(g.colors || []).filter(Boolean).join(', ')})`;

/** Konva props for a gradient fill over a w×h box. */
export function konvaGradient(g, w, h) {
  const l = gradientLine(w, h, g.angle ?? 90);
  return {
    fillLinearGradientStartPoint: { x: l.x1, y: l.y1 },
    fillLinearGradientEndPoint: { x: l.x2, y: l.y2 },
    fillLinearGradientColorStops: gradientStops(g).flat(),
  };
}

/** Polygon points of a slanted tab shape (w×h). flip = slant on the left edge. */
export function slantPoints(w, h, flip) {
  const k = Math.min(w * 0.3, h * 0.38);
  return flip ? [k, 0, w, 0, w, h, 0, h] : [0, 0, w, 0, w - k, h, 0, h];
}

export const GRADIENT_PRESETS = [
  { name: 'Ocean', colors: ['#0ea5e9', '#2563eb'], angle: 135 },
  { name: 'Royal', colors: ['#4f46e5', '#9333ea'], angle: 135 },
  { name: 'Sunset', colors: ['#f97316', '#db2777'], angle: 135 },
  { name: 'Flame', colors: ['#dc2626', '#f59e0b'], angle: 90 },
  { name: 'Forest', colors: ['#15803d', '#84cc16'], angle: 135 },
  { name: 'Teal', colors: ['#0f766e', '#22d3ee'], angle: 90 },
  { name: 'Midnight', colors: ['#0f172a', '#1e3a8a'], angle: 90 },
  { name: 'Navy gold', colors: ['#0f1b33', '#1e3a8a', '#b45309'], angle: 90 },
  { name: 'Rose', colors: ['#fda4af', '#f0abfc'], angle: 135 },
  { name: 'Peach', colors: ['#fed7aa', '#fecaca'], angle: 135 },
  { name: 'Mint', colors: ['#d1fae5', '#e0f2fe'], angle: 135 },
  { name: 'Newsprint', colors: ['#fdfbf5', '#f1ead8'], angle: 180 },
  { name: 'Saffron', colors: ['#ff9933', '#ffffff', '#138808'], angle: 90 },
  { name: 'Kannada', colors: ['#facc15', '#dc2626'], angle: 90 },
  { name: 'Silver', colors: ['#f8fafc', '#cbd5e1'], angle: 180 },
  { name: 'Charcoal', colors: ['#374151', '#111827'], angle: 180 },
];
