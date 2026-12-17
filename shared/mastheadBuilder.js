// Masthead builder: a front-page header assembled from zones.
//
//   ┌──────────────────────── top strip ────────────────────────┐  headlines | links | info
//   │ left ear │            TITLE / LOGO             │ right ear │  text | weather | datebox | qr | picture | headlines | links
//   │          │            under-title line         │           │  tagline | links | label | dateline
//   └─────────────────────── bottom strip ──────────────────────┘  bar | info | headlines | rule
//
// The 7 ready templates are presets of this layout; "Build your own" edits it freely.
// Headline teasers are filled automatically from the articles and show the page they are
// on through the {artpage:ID} token, so the numbers stay right after pages are reordered.
import { fontString } from './textLayout.js';
import { createText, createShape, createImage, uid } from './elements.js';

export const MASTHEAD_PRESETS = [
  { id: 'simple', name: 'Simple', description: 'Title with two text boxes and a date line', layout: { top: 'none', left: 'text', right: 'text', under: 'dateline', bottom: 'rule' } },
  { id: 'newspaper', name: 'Newspaper', description: 'Top headlines, picture teasers, information bar', layout: { top: 'headlines', left: 'picture', right: 'picture', under: 'none', bottom: 'info' } },
  { id: 'weather', name: 'Weather & teasers', description: 'Headlines with page numbers on top, weather left, photo right, links under the title, coloured bar', layout: { top: 'headlines', left: 'weather', right: 'picture', under: 'links', bottom: 'bar' } },
  { id: 'datebox', name: 'Date box & QR', description: 'Website and social links on top, big date box left, QR code right, headlines with page numbers below', layout: { top: 'links', left: 'datebox', right: 'qr', under: 'none', bottom: 'headlines' } },
  { id: 'headlines', name: 'Headlines first', description: 'Headlines on top, date box left, weather right, coloured bar', layout: { top: 'headlines', left: 'datebox', right: 'weather', under: 'none', bottom: 'bar' } },
  { id: 'pictures', name: 'Picture teasers', description: 'Two picture teasers beside the title, label under it, information bar', layout: { top: 'none', left: 'picture', right: 'picture', under: 'label', bottom: 'info' } },
  { id: 'canvas', name: 'Design your own', description: 'Totally free: place your own text, images, shapes and lines anywhere in the header', layout: { mode: 'canvas', top: 'none', left: 'none', right: 'none', under: 'none', bottom: 'nothing' } },
  { id: 'image', name: 'Full header image', description: 'Upload a complete header designed elsewhere (Photoshop, Canva…) – it fills the whole header', layout: { mode: 'image', top: 'none', left: 'none', right: 'none', under: 'none', bottom: 'none' } },
  { id: 'clean', name: 'Clean', description: 'Just the title, a tagline and one coloured bar', layout: { top: 'none', left: 'none', right: 'none', under: 'tagline', bottom: 'bar' } },
];

export const ZONE_OPTIONS = {
  top: [['none', 'Nothing'], ['headlines', 'Headlines with page numbers'], ['links', 'Website & social links'], ['info', 'Information bar']],
  ear: [['none', 'Nothing'], ['text', 'Text box (optional image)'], ['image', 'Image / logo'], ['weather', 'Weather'], ['datebox', 'Big date box'], ['qr', 'QR code'], ['picture', 'Picture teaser'], ['headlines', 'Inside headlines'], ['links', 'Website & social links']],
  under: [['none', 'Nothing'], ['tagline', 'Tagline'], ['links', 'Website & social links'], ['label', 'Coloured label'], ['dateline', 'Date line']],
  bottom: [['none', 'Thin rule'], ['bar', 'Coloured bar'], ['info', 'Information bar'], ['headlines', 'Headlines with page numbers'], ['rule', 'Double rule'], ['nothing', 'Nothing']],
};

/**
 * "Full header image": the uploaded picture is the header. Width between the margins or
 * edge to edge, height from the picture's proportions (or a fixed height in mm).
 * `k.full` = { pageW } for edge-to-edge. Returns { x, y, w, h } of the picture.
 */
export function headerImageBox(k, img, widthMode, heightMm) {
  const { X, W, g } = k;
  const edge = widthMode === 'page';
  const x = edge ? 0 : X;
  const w = edge ? g.pageW : W;
  const y = edge ? 0 : k.top;
  const ratio = img?.width && img?.height ? img.height / img.width : 0.16;
  const maxH = g.contentH * 0.4;
  const h = heightMm > 0 ? Math.min(maxH, heightMm * (96 / 25.4)) : Math.min(maxH, Math.max(30, w * ratio));
  return { x, y, w, h };
}

function drawHeaderImage(k, img, widthMode, heightMm, role, fit) {
  const { add } = k;
  const b = headerImageBox(k, img, widthMode, heightMm);
  if (img?.url) {
    add(createImage({ id: img.id, url: img.url, original_url: img.original_url || img.url, width: img.width, height: img.height },
      { x: b.x, y: b.y, width: b.w, height: b.h, fit: fit || (heightMm > 0 ? 'cover' : 'contain'), role }));
  } else {
    add({ ...createShape('rect', { x: b.x, y: b.y, width: b.w, height: b.h, fill: '#f8fafc', stroke: '#94a3b8', strokeWidth: 0.75, cornerRadius: 4 }), placeholder: true });
    add(createText('label', 'Upload your header image (Headers → Full header image)', { x: b.x, y: b.y + b.h / 2 - 8, width: b.w, height: 16, align: 'center', fontFamily: 'sans', fontSize: 10, fontWeight: '700', color: '#94a3b8', placeholder: true }));
  }
  return Math.max(k.top, b.y + b.h);
}

/** Inner page top made of the same picture (when "also on inner pages" is ticked). */
export function buildImagePageTop(k) {
  const m = k.s.masthead || {};
  const full = headerImageBox(k, m.headerImage, m.headerImageWidth, m.headerImageHeightMm);
  const innerMm = (full.h * 0.55) / (96 / 25.4);
  const bottom = drawHeaderImage(k, m.headerImage, m.headerImageWidth, innerMm, 'headerImage', m.headerImageHeightMm > 0 ? 'cover' : 'contain');
  return bottom + 6;
}

export const WEATHER_CONDITIONS = [['sunny', 'Sunny'], ['partly', 'Partly cloudy'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['storm', 'Thunderstorm']];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lines = (t) => String(t || '').split(/\\n|\n/);

const SOCIAL = [
  ['facebook', 'f', '#1877f2'],
  ['x', 'X', '#111111'],
  ['instagram', 'ig', '#d6249f'],
  ['youtube', '▶', '#ff0000'],
];

/**
 * Build the masthead elements. `k` is the drawing kit from buildPageChrome:
 * { add, X, W, top, g, s, measurer, primary, secondary, onColor, grad }
 * Returns the new top (first free y below the masthead).
 */
export function buildBuilderMasthead(k) {
  const { add, X, W, g, s, measurer, primary, secondary, onColor, grad } = k;
  const m = s.masthead || {};
  const L = m.layout || {};
  const d = m.data || {};
  let top = k.top;
  if (L.mode === 'canvas') {
    // free-form header: whatever the user designed on the page (text, images, shapes, lines…)
    const c = m.custom || {};
    if (!c.elements?.length) {
      const h = 110;
      add({ ...createShape('rect', { x: X, y: top, width: W, height: h, fill: '#f8fafc', stroke: '#94a3b8', strokeWidth: 0.75, cornerRadius: 4 }), placeholder: true });
      add(createText('label', 'Free-form header – click “Edit header on page” to design it', { x: X, y: top + h / 2 - 8, width: W, height: 16, align: 'center', fontFamily: 'sans', fontSize: 10, fontWeight: '700', color: '#94a3b8', placeholder: true }));
      return top + h + 6;
    }
    for (const e of c.elements) add({ ...e, id: uid('hd') });
    void onColor; void secondary; void measurer; void primary; void grad;
    return Math.max(top, c.bottom || top) + 4;
  }
  if (L.mode === 'image') {
    // the whole masthead is one picture; optional date line and bottom strip under it
    top = drawHeaderImage(k, m.headerImage, m.headerImageWidth, m.headerImageHeightMm, 'headerImage') + 3;
    if (L.under === 'dateline') {
      add(createText('label', '{date}   •   {edition}   •   {price}', { x: X, y: top, width: W, height: 12, align: 'center', fontFamily: 'sans', fontSize: 8, fontWeight: '700', color: '#333', lineHeight: 1.25 }));
      top += 14;
    }
    if (L.bottom === 'bar') { add(createShape('rect', { x: X, y: top, width: W, height: 6, fill: primary, stroke: '', strokeWidth: 0, gradient: grad(90) })); top += 11; }
    else if (L.bottom === 'rule') {
      add(createShape('thickRule', { x: X, y: top, width: W, height: 4, strokeWidth: 2.5, stroke: '#111' }));
      add(createShape('hline', { x: X, y: top + 4, width: W, height: 2, strokeWidth: 0.6, stroke: '#111' }));
      top += 12;
    } else if (L.bottom === 'none') { add(createShape('hline', { x: X, y: top, width: W, height: 2, strokeWidth: 0.75, stroke: '#111' })); top += 8; }
    else top += 4;
    void onColor; void secondary; void measurer;
    return top;
  }
  let lineIdx = 0; // line teaser slots
  let picIdx = 0; // picture teaser slots
  const txt = (role, text, o) => add(createText(role, text, { fontFamily: 'sans', fontWeight: '400', fontSize: 8, lineHeight: 1.25, color: '#222', height: 12, ...o }));
  const box = (x, y, w, h, o = {}) => add(createShape('rect', { x, y, width: w, height: h, fill: o.fill ?? '', stroke: o.stroke ?? '', strokeWidth: o.strokeWidth ?? 0, cornerRadius: o.radius || 0, gradient: o.gradient || null }));
  const rule = (x, y, w, sw = 0.6, color = '#111') => add(createShape('hline', { x, y, width: w, height: 2, strokeWidth: sw, stroke: color }));
  const vrule = (x, y, h, color = '#9ca3af') => add(createShape('vline', { x, y, width: 2, height: h, strokeWidth: 0.6, stroke: color }));
  const measure = (t, size, weight = '400', family = 'sans') => measurer.width(t, fontString({ fontFamily: family, fontSize: size, fontWeight: weight }));

  // ---------------------------------------------------------------- reusable blocks
  const lineTeaserRow = (y, h) => {
    const n = 3;
    const gap = 14;
    const w = (W - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const x = X + i * (w + gap);
      add(createText('teaser', '', { x, y: y + (h - 13) / 2, width: w, height: 13, fontFamily: 'sans', fontWeight: '700', fontSize: 8.5, lineHeight: 1.3, color: '#111', teaserKind: 'line', teaserIndex: lineIdx++ }));
      if (i) vrule(x - gap / 2 - 1, y + 3, h - 6);
    }
  };

  const linksRow = (x, y, w, h, align = 'spread', color = '#222') => {
    const size = 8;
    const items = SOCIAL.filter(([key]) => d[key]);
    // website on the left (or centred when there are no socials)
    if (d.website) {
      txt('label', '{website}', { x, y: y + (h - 12) / 2, width: align === 'center' ? w : w * 0.4, height: 12, fontWeight: '700', fontSize: size, color, align: align === 'center' && !items.length ? 'center' : 'left' });
    }
    // social chips from the right edge
    let cx = x + w;
    for (const [key, letter, colour] of [...items].reverse()) {
      const handle = String(d[key]);
      const tw = measure(handle, size) + 2;
      cx -= tw;
      txt('label', handle, { x: cx, y: y + (h - 12) / 2, width: tw + 2, height: 12, fontSize: size, color });
      cx -= 15;
      add(createShape('ellipse', { x: cx, y: y + (h - 12) / 2, width: 12, height: 12, fill: colour, stroke: '', strokeWidth: 0 }));
      txt('label', letter, { x: cx, y: y + (h - 12) / 2 + 1.5, width: 12, height: 10, fontSize: letter.length > 1 ? 5.5 : 7, fontWeight: '700', color: '#fff', align: 'center', lineHeight: 1.1 });
      cx -= 10;
    }
  };

  const infoBar = (y, h) => {
    box(X, y, W, h, { fill: primary, gradient: grad(90) });
    txt('label', d.info || '{date}', { x: X + 8, y: y + (h - 12) / 2 + 0.5, width: W - 16, height: 12, fontSize: 8.5, fontWeight: '700', color: onColor, align: 'center', letterSpacing: 0.4 });
  };

  // ---------------------------------------------------------------- ear blocks
  const weatherIcon = (x, y, sz, cond) => {
    const sun = () => {
      add(createShape('ellipse', { x: x + sz * 0.1, y: y + sz * 0.05, width: sz * 0.55, height: sz * 0.55, fill: '#facc15', stroke: '#f59e0b', strokeWidth: 1, gradient: { colors: ['#fde047', '#f59e0b'], angle: 135 } }));
    };
    const cloud = (dx, dy, sc, color) => {
      add(createShape('ellipse', { x: x + dx, y: y + dy + sz * 0.12 * sc, width: sz * 0.42 * sc, height: sz * 0.3 * sc, fill: color, stroke: '', strokeWidth: 0 }));
      add(createShape('ellipse', { x: x + dx + sz * 0.18 * sc, y: y + dy, width: sz * 0.42 * sc, height: sz * 0.4 * sc, fill: color, stroke: '', strokeWidth: 0 }));
      add(createShape('ellipse', { x: x + dx + sz * 0.38 * sc, y: y + dy + sz * 0.1 * sc, width: sz * 0.4 * sc, height: sz * 0.32 * sc, fill: color, stroke: '', strokeWidth: 0 }));
    };
    if (cond === 'sunny') { add(createShape('ellipse', { x: x + sz * 0.15, y: y + sz * 0.1, width: sz * 0.7, height: sz * 0.7, fill: '#facc15', stroke: '', strokeWidth: 0, gradient: { colors: ['#fde047', '#f97316'], angle: 135 } })); return; }
    if (cond === 'partly') { sun(); cloud(sz * 0.12, sz * 0.32, 1, '#e2e8f0'); return; }
    const dark = cond === 'cloudy' ? '#cbd5e1' : '#94a3b8';
    cloud(sz * 0.05, sz * 0.12, 1.05, dark);
    if (cond === 'rain' || cond === 'storm') {
      for (let i = 0; i < 3; i++) add(createShape('vline', { x: x + sz * (0.22 + i * 0.2), y: y + sz * 0.6, width: 2, height: sz * 0.28, strokeWidth: 1.4, stroke: '#2563eb' }));
    }
    if (cond === 'storm') add(createShape('vline', { x: x + sz * 0.5, y: y + sz * 0.55, width: 2, height: sz * 0.35, strokeWidth: 2.4, stroke: '#f59e0b' }));
  };

  const ear = (type, x, y, w, h, side) => {
    const outer = side === 'left' ? x : x + w; // edge facing the page border
    const earImg = side === 'left' ? d.leftImage : d.rightImage;
    const putImg = (ix, iy, iw, ih) => add(createImage({ id: earImg.id, url: earImg.url, original_url: earImg.original_url || earImg.url, width: earImg.width, height: earImg.height }, { x: ix, y: iy, width: iw, height: ih, fit: 'contain', role: 'earImage' }));
    if (type === 'text') {
      const earText = lines(side === 'left' ? d.leftText : d.rightText).join('\n').trim();
      box(x, y, w, h, { stroke: '#111', strokeWidth: 0.75 });
      if (earImg?.url && earText) {
        // picture on the outer side, text beside it
        const iw = Math.min(w * 0.42, (h - 8) * ((earImg.width || 1) / (earImg.height || 1)));
        const ix = side === 'left' ? x + 4 : x + w - 4 - iw;
        putImg(ix, y + 4, iw, h - 8);
        txt('label', earText, { x: side === 'left' ? ix + iw + 4 : x + 4, y, width: w - iw - 12, height: h, align: 'center', verticalAlign: 'middle', fontSize: 9, fontWeight: '700', lineHeight: 1.35 });
      } else if (earImg?.url) putImg(x + 4, y + 4, w - 8, h - 8);
      else txt('label', earText, { x: x + 4, y, width: w - 8, height: h, align: 'center', verticalAlign: 'middle', fontSize: 9, fontWeight: '700', lineHeight: 1.35 });
    } else if (type === 'image') {
      if (earImg?.url) putImg(x, y, w, h);
      else {
        box(x, y, w, h, { fill: '#f8fafc', stroke: '#94a3b8', strokeWidth: 0.75, radius: 4 });
        txt('label', 'Image', { x, y: y + h / 2 - 7, width: w, align: 'center', color: '#94a3b8', placeholder: true });
      }
    } else if (type === 'weather') {
      const wd = d.weather || {};
      box(x, y, w, h, { fill: '#e0f2fe', gradient: { colors: ['#e0f2fe', '#f0f9ff'], angle: 180 }, radius: 6 });
      const sz = clamp(h * 0.55, 30, 70);
      weatherIcon(x + 6, y + (h - sz) / 2, sz, wd.condition || 'partly');
      const tx = x + 12 + sz;
      const tw = w - sz - 16;
      txt('label', String(wd.city || '').toUpperCase(), { x: tx, y: y + h * 0.1, width: tw, fontSize: 8, fontWeight: '700', color: '#0c4a6e', letterSpacing: 0.6 });
      txt('label', wd.temp || '', { x: tx, y: y + h * 0.1 + 12, width: tw, height: h * 0.4, fontFamily: 'oswald', fontWeight: '700', fontSize: clamp(h * 0.3, 14, 34), color: '#0f172a', lineHeight: 1.1 });
      const cond = (WEATHER_CONDITIONS.find(([k2]) => k2 === wd.condition) || [0, ''])[1];
      txt('label', `${cond}${wd.hi || wd.lo ? `  ·  H ${wd.hi || '–'}  L ${wd.lo || '–'}` : ''}`, { x: tx, y: y + h - 20, width: tw, fontSize: 7.5, color: '#334155' });
    } else if (type === 'datebox') {
      const bw = Math.min(w, h * 1.1);
      const bx = side === 'left' ? x : x + w - bw;
      box(bx, y, bw, h, { fill: primary, gradient: grad(160), radius: 6 });
      txt('label', '{weekday}', { x: bx, y: y + h * 0.08, width: bw, align: 'center', fontSize: clamp(h * 0.1, 7, 10), fontWeight: '700', color: onColor, letterSpacing: 0.6, height: 14 });
      txt('label', '{day}', { x: bx, y: y + h * 0.2, width: bw, height: h * 0.55, align: 'center', verticalAlign: 'middle', fontFamily: 'oswald', fontWeight: '700', fontSize: clamp(h * 0.46, 22, 64), color: onColor, lineHeight: 1 });
      txt('label', '{month} {year}', { x: bx, y: y + h * 0.76, width: bw, align: 'center', fontSize: clamp(h * 0.1, 7, 10), fontWeight: '700', color: onColor, height: 14 });
      const rest = w - bw - 8;
      if (rest > 70) {
        const rx = side === 'left' ? bx + bw + 8 : x;
        txt('label', '{edition}', { x: rx, y: y + h * 0.25, width: rest, fontSize: 8.5, fontWeight: '700', align: side === 'left' ? 'left' : 'right' });
        txt('label', 'Price {price}', { x: rx, y: y + h * 0.25 + 14, width: rest, fontSize: 8, align: side === 'left' ? 'left' : 'right' });
        txt('label', '{pages} Pages', { x: rx, y: y + h * 0.25 + 27, width: rest, fontSize: 8, align: side === 'left' ? 'left' : 'right' });
      }
    } else if (type === 'qr') {
      const q = d.qr || {};
      const sz = Math.min(h - 2, w);
      const qx = side === 'left' ? x : x + w - sz;
      add(createShape('qr', { x: qx, y, width: sz, height: sz, fill: '#ffffff', stroke: '#111111', strokeWidth: 0, modules: q.modules || null }));
      const rest = w - sz - 8;
      if (rest > 50) {
        const rx = side === 'left' ? qx + sz + 8 : x;
        txt('label', q.caption || 'Scan to read online', { x: rx, y: y + h / 2 - 16, width: rest, height: 32, fontSize: 8.5, fontWeight: '700', align: side === 'left' ? 'left' : 'right', lineHeight: 1.3 });
        txt('label', '{website}', { x: rx, y: y + h / 2 + 12, width: rest, fontSize: 7.5, color: '#1d4ed8', align: side === 'left' ? 'left' : 'right' });
      }
    } else if (type === 'picture') {
      const iw = Math.min(w * 0.48, h * 1.35);
      const ix = side === 'left' ? x : x + w - iw;
      const tx = side === 'left' ? x + iw + 6 : x;
      const idx = picIdx++;
      add(createImage(null, { x: ix, y, width: iw, height: h, role: 'teaserImage', teaserIndex: idx, src: '', naturalWidth: 1600, naturalHeight: 1000 }));
      add(createText('teaser', '', { x: tx, y, width: w - iw - 6, height: h, fontFamily: 'serif', fontWeight: '700', fontSize: clamp(h * 0.11, 8, 12), lineHeight: 1.2, color: '#111', teaserKind: 'picture', teaserIndex: idx, verticalAlign: 'middle' }));
    } else if (type === 'headlines') {
      box(x, y, w, h, { stroke: secondary, strokeWidth: 0.75, radius: 4 });
      txt('label', 'INSIDE', { x: x + 6, y: y + 4, width: w - 12, fontSize: 7.5, fontWeight: '700', color: secondary, letterSpacing: 1.2 });
      const rowH = (h - 18) / 3;
      for (let i = 0; i < 3; i++) {
        add(createText('teaser', '', { x: x + 6, y: y + 17 + i * rowH, width: w - 12, height: rowH, fontFamily: 'sans', fontWeight: '700', fontSize: 7.5, lineHeight: 1.25, color: '#111', teaserKind: 'line', teaserIndex: lineIdx++ }));
      }
    } else if (type === 'links') {
      box(x, y, w, h, { fill: '#f8fafc', stroke: '#e2e8f0', strokeWidth: 0.75, radius: 4 });
      txt('label', 'Read us online', { x: x + 6, y: y + 6, width: w - 12, fontSize: 8, fontWeight: '700', color: primary });
      const rows = [['website', '🌐'], ...SOCIAL].filter(([key]) => d[key]).slice(0, 5);
      const rh = Math.min(14, (h - 22) / Math.max(1, rows.length));
      rows.forEach(([key, letter, colour], i) => {
        const ry = y + 20 + i * rh;
        if (key === 'website') txt('label', '{website}', { x: x + 6, y: ry, width: w - 12, fontSize: 7.5, color: '#1d4ed8', fontWeight: '700' });
        else {
          add(createShape('ellipse', { x: x + 6, y: ry, width: 10, height: 10, fill: colour, stroke: '', strokeWidth: 0 }));
          txt('label', letter, { x: x + 6, y: ry + 1.5, width: 10, height: 9, fontSize: letter.length > 1 ? 4.5 : 6, fontWeight: '700', color: '#fff', align: 'center', lineHeight: 1.1 });
          txt('label', String(d[key]), { x: x + 20, y: ry, width: w - 26, fontSize: 7.5 });
        }
      });
    }
    void outer;
  };

  // ---------------------------------------------------------------- top strip
  if (L.top === 'headlines') {
    lineTeaserRow(top, 18);
    top += 18;
    rule(X, top, W);
    top += 6;
  } else if (L.top === 'links') {
    linksRow(X, top, W, 16);
    top += 16;
    rule(X, top, W);
    top += 6;
  } else if (L.top === 'info') {
    infoBar(top, 18);
    top += 24;
  }

  // ---------------------------------------------------------------- main row
  const Hm = clamp(g.contentH * 0.085, 72, 130);
  const earW = (t) => (t === 'none' || !t ? 0 : t === 'picture' ? clamp(W * 0.25, 150, 320) : t === 'datebox' ? clamp(W * 0.17, 90, 220) : t === 'qr' ? clamp(W * 0.17, 80, 220) : clamp(W * 0.2, 110, 260));
  const lw = earW(L.left);
  const rw = earW(L.right);
  const gap = 12;
  const tx0 = X + (lw ? lw + gap : 0);
  const tx1 = X + W - (rw ? rw + gap : 0);
  const tW = tx1 - tx0;
  const underH = L.under && L.under !== 'none' ? 16 : 0;
  const titleH = Hm - underH;
  if (lw) ear(L.left, X, top, lw, Hm, 'left');
  if (rw) ear(L.right, X + W - rw, top, rw, Hm, 'right');

  // ---- title: newspaper name and/or logo image (both optional) ----
  const showLogo = !!(m.showLogo && m.logo?.url);
  const showText = m.showText !== false;
  const logoEl = (x, y, w, h) => {
    const lg = m.logo;
    add(createImage({ id: lg.id, url: lg.url, original_url: lg.original_url || lg.url, width: lg.width, height: lg.height }, { x, y, width: w, height: h, fit: 'contain', role: 'logo' }));
  };
  if (showLogo && !showText) {
    logoEl(tx0, top + 2, tW, titleH - 4);
  } else if (showText) {
    const name = s.newspaperName || 'Newspaper';
    const indic = /[\u0C80-\u0CFF\u0900-\u097F]/.test(name);
    const font = /[\u0C80-\u0CFF]/.test(name) ? 'kannada-display' : /[\u0900-\u097F]/.test(name) ? 'hindi-serif' : m.titleFont || 'oswald';
    const weight = font === 'blackletter' ? '400' : '700';
    const textProps = { fontFamily: font, fontWeight: weight, verticalAlign: 'middle', color: m.titleColor || primary, lineHeight: indic ? 1.4 : 1.05 };
    if (showLogo && m.logoPosition === 'above') {
      const lh = titleH * 0.42;
      logoEl(tx0, top + 2, tW, lh - 4);
      const th = titleH - lh;
      const size = clamp((100 * tW * 0.92) / Math.max(1, measure(name, 100, weight, font)), 12, th * (indic ? 0.6 : 0.8));
      add(createText('masthead', name, { ...textProps, x: tx0, y: top + lh, width: tW, height: th, fontSize: size, align: 'center' }));
    } else if (showLogo) {
      // logo beside the name, the pair centred in the title area
      const lg = m.logo;
      const lh = titleH * 0.86;
      const lw = Math.min(tW * 0.35, lh * ((lg.width || 1) / (lg.height || 1)));
      const gapL = 10;
      const textW = tW - lw - gapL;
      const size = clamp((100 * textW * 0.96) / Math.max(1, measure(name, 100, weight, font)), 12, titleH * (indic ? 0.6 : 0.8));
      const realW = Math.min(textW, measure(name, size, weight, font) + 4);
      const groupW = lw + gapL + realW;
      const gx = tx0 + (tW - groupW) / 2;
      const right = m.logoPosition === 'right';
      logoEl(right ? gx + realW + gapL : gx, top + (titleH - lh) / 2, lw, lh);
      add(createText('masthead', name, { ...textProps, x: right ? gx : gx + lw + gapL, y: top, width: realW + 2, height: titleH, fontSize: size, align: 'left' }));
    } else {
      const size = clamp((100 * tW * 0.92) / Math.max(1, measure(name, 100, weight, font)), 14, titleH * (indic ? 0.6 : 0.8));
      add(createText('masthead', name, { ...textProps, x: tx0, y: top, width: tW, height: titleH, fontSize: size, align: 'center' }));
    }
  }
  if (underH) {
    const uy = top + titleH;
    if (L.under === 'tagline') txt('label', '{tagline}', { x: tx0, y: uy + 1, width: tW, align: 'center', fontFamily: 'serif', italic: true, fontSize: 9.5, height: 14, color: '#444' });
    else if (L.under === 'dateline') txt('label', '{date}   •   {edition}   •   {price}', { x: tx0, y: uy + 2, width: tW, align: 'center', fontSize: 8, fontWeight: '700', color: '#333' });
    else if (L.under === 'links') linksRow(tx0 + tW * 0.12, uy, tW * 0.76, 15, 'spread');
    else if (L.under === 'label') {
      const lt = d.label || '{tagline}';
      const lwid = Math.min(tW, measure(lt.replace(/\{[a-z]+\}/g, 'xxxxxxxx'), 8.5, '700') + 28);
      box(tx0 + (tW - lwid) / 2, uy + 1, lwid, 14, { fill: secondary, radius: 7 });
      txt('label', lt, { x: tx0 + (tW - lwid) / 2, y: uy + 2.5, width: lwid, align: 'center', fontSize: 8.5, fontWeight: '700', color: onColor });
    }
  }
  top += Hm + 4;

  // ---------------------------------------------------------------- bottom strip
  if (L.bottom === 'bar') {
    box(X, top, W, 7, { fill: primary, gradient: grad(90) });
    top += 13;
  } else if (L.bottom === 'info') {
    infoBar(top, 19);
    top += 26;
  } else if (L.bottom === 'headlines') {
    rule(X, top, W, 1.2, primary);
    lineTeaserRow(top + 2, 20);
    top += 24;
    rule(X, top, W, 1.2, primary);
    top += 8;
  } else if (L.bottom === 'rule') {
    add(createShape('thickRule', { x: X, y: top, width: W, height: 4, strokeWidth: 2.5, stroke: '#111' }));
    rule(X, top + 4, W);
    top += 12;
  } else {
    rule(X, top, W, 0.75);
    top += 8;
  }
  return top;
}

// ------------------------------------------------------------------ teasers ----------
const trunc = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);

/**
 * Fill teaser slots (role 'teaser' / 'teaserImage') in a list of chrome elements.
 * articlePages: articleId -> page number. Stories on later pages are preferred, by priority.
 */
export function fillTeaserElements(elements, articles, articlePages = {}) {
  const slots = elements.filter((e) => e.role === 'teaser' || e.role === 'teaserImage');
  if (!slots.length) return elements;
  const ranked = [...(articles || [])].sort((a, b) => {
    const pa = articlePages[a.id] ?? 999;
    const pb = articlePages[b.id] ?? 999;
    const fa = pa === 1 ? 1 : 0;
    const fb = pb === 1 ? 1 : 0;
    return fa - fb || (Number(a.priority) || 3) - (Number(b.priority) || 3) || pa - pb || a.id - b.id;
  });
  const used = new Set();
  const pictureCount = Math.max(-1, ...slots.filter((e) => e.teaserKind === 'picture').map((e) => e.teaserIndex)) + 1;
  const pics = [];
  for (let i = 0; i < pictureCount; i++) {
    const a = ranked.find((x) => !used.has(x.id) && x.featured_image) || null;
    if (a) used.add(a.id);
    pics.push(a);
  }
  const lineCount = Math.max(-1, ...slots.filter((e) => e.teaserKind === 'line').map((e) => e.teaserIndex)) + 1;
  const linesA = [];
  for (let i = 0; i < lineCount; i++) {
    const a = ranked.find((x) => !used.has(x.id)) || null;
    if (a) used.add(a.id);
    linesA.push(a);
  }
  return elements.map((e) => {
    if (e.role === 'teaserImage') {
      const a = pics[e.teaserIndex];
      const img = a?.featured_image;
      return img
        ? { ...e, articleId: null, teaserArticleId: a.id, src: img.url, printSrc: img.original_url || img.url, mediaId: img.id, naturalWidth: img.width, naturalHeight: img.height }
        : { ...e, teaserArticleId: null, src: '' };
    }
    if (e.role === 'teaser') {
      const a = e.teaserKind === 'picture' ? pics[e.teaserIndex] : linesA[e.teaserIndex];
      if (!a) return { ...e, teaserArticleId: null, paragraphs: [] };
      if (e.teaserKind === 'picture') {
        return { ...e, teaserArticleId: a.id, paragraphs: [{ runs: [{ text: trunc(a.headline || '', 90) }] }, { runs: [{ text: 'Page {artpage:' + a.id + '}', b: true }] }] };
      }
      return { ...e, teaserArticleId: a.id, paragraphs: [{ runs: [{ text: trunc(a.headline || '', 64) }, { text: `  P{artpage:${a.id}}`, b: true }] }] };
    }
    return e;
  });
}

/** Fill teasers on the front page of a page list (engine or editor pages). */
export function fillTeasers(pages, articles, articlePages) {
  return pages.map((p) => ((p.isFront ?? p.is_front) ? { ...p, elements: fillTeaserElements(p.elements, articles, articlePages) } : p));
}
