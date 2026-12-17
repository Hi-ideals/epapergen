// Inner page top ("running head") builder for pages 2, 3, 4 …
//
//   [ left block ]          [ centre block ]          [ right block ]
//   ───────────────────────────── rule ─────────────────────────────
//   (optional second row: ─────────  PAGE NAME  ─────────)
//
// Blocks show the paper name (text or logo), the page name ("section", set per page),
// the date and the page number. With `outer` on, the left/right blocks swap on even pages
// so the page number always sits on the outer edge of a printed spread.
import { fontString } from './textLayout.js';
import { createText, createShape, createImage } from './elements.js';

export const PAGE_TOP_PRESETS = [
  { id: 'simple', name: 'Simple line', description: 'Paper name, date, page number – the page name in the middle', layout: { left: 'paper', center: 'pageName', right: 'dateNumber', size: 'small', band: false, rule: 'thick', secondRow: 'none', outer: false } },
  { id: 'newspaper', name: 'Newspaper', description: 'Logo with the date, big page name, big page number', layout: { left: 'paperTab', center: 'pageName', right: 'number', size: 'large', band: false, rule: 'colour', secondRow: 'none', outer: false } },
  { id: 'band', name: 'Colour band', description: 'A coloured band: page name, date, page number', layout: { left: 'pageName', center: 'date', right: 'numberBox', size: 'medium', band: true, rule: 'none', secondRow: 'none', outer: false } },
  { id: 'centred', name: 'Centred name', description: 'A small date line, the page name big in the middle between rules', layout: { left: 'paper', center: 'date', right: 'smallNumber', size: 'small', band: false, rule: 'thick', secondRow: 'centredName', outer: false } },
  { id: 'nametab', name: 'Name tab', description: 'The page name in a coloured tab, date, big page number', layout: { left: 'pageNameTab', center: 'paperDate', right: 'number', size: 'large', band: false, rule: 'colour', secondRow: 'none', outer: false } },
  { id: 'outer', name: 'Outer page number', description: 'Big page number on the outer edge (left on even pages), paper name and page name', layout: { left: 'bigNumberBox', center: 'none', right: 'nameDate', size: 'large', band: false, rule: 'thin', secondRow: 'none', outer: true } },
];

export const PAGE_TOP_BLOCKS = [
  ['none', 'Nothing'],
  ['paper', 'Paper name / logo'],
  ['paperTab', 'Paper name in coloured tab + date'],
  ['paperDate', 'Paper name • date'],
  ['pageName', 'Page name (big)'],
  ['pageNameTab', 'Page name in coloured tab'],
  ['nameDate', 'Page name + date'],
  ['date', 'Date'],
  ['number', 'Big page number'],
  ['smallNumber', 'Page number (small)'],
  ['numberBox', 'Page number in a box'],
  ['dateNumber', 'Date + page number box'],
  ['bigNumberBox', 'Big page number box + paper name'],
];

export const PAGE_TOP_RULES = [['none', 'No rule'], ['thin', 'Thin rule'], ['thick', 'Thick rule'], ['colour', 'Coloured rule'], ['double', 'Double rule']];
export const PAGE_TOP_SIZES = [['small', 'Small (one line)'], ['medium', 'Medium'], ['large', 'Large']];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function pickFont(text, latin) {
  if (/[ಀ-೿]/.test(text)) return 'kannada-display';
  if (/[ऀ-ॿ]/.test(text)) return 'hindi-serif';
  return latin;
}

/**
 * k: drawing kit { add, X, W, top, s, measurer, primary, secondary, onColor, grad }
 * page: { pageNumber, section }
 * Returns the new top.
 */
export function buildPageTop(k, page) {
  const { add, X, W, s, measurer, primary, onColor, grad } = k;
  const cfg = s.pageTop?.layout || PAGE_TOP_PRESETS[1].layout;
  const pageNo = Number(page.pageNumber) || 2;
  const section = page.section || 'NEWS';
  // outer edge: left block on even (left-hand) pages, swapped to the right on odd pages
  const swap = cfg.outer && pageNo % 2 === 1;
  const leftType = swap ? cfg.right : cfg.left;
  const rightType = swap ? cfg.left : cfg.right;
  const H = cfg.size === 'large' ? 46 : cfg.size === 'medium' ? 30 : 20;
  const band = !!cfg.band;
  const ink = band ? onColor : '#111111';
  let top = k.top;

  const txt = (role, text, o) => add(createText(role, text, { fontFamily: 'sans', fontWeight: '700', fontSize: 9, lineHeight: 1.2, color: ink, height: 14, ...o }));
  const measure = (t, size, weight, family) => measurer.width(t, fontString({ fontFamily: family, fontSize: size, fontWeight: weight }));
  const slant = (x, y, w, h, fill, flip) => add(createShape('slant', { x, y, width: w, height: h, fill, stroke: '', strokeWidth: 0, flip: !!flip, gradient: grad(90) }));
  const logo = s.masthead?.showLogo && s.masthead?.logo?.url ? s.masthead.logo : null;

  if (band) add(createShape('rect', { x: X, y: top, width: W, height: H, fill: primary, stroke: '', strokeWidth: 0, gradient: grad(90) }));

  /** Draw a block inside (x, w) aligned left/center/right. */
  const block = (type, x, w, align) => {
    const y = top;
    const pad = band ? 8 : 0;
    const bx = x + (align === 'left' ? pad : 0);
    const bw = w - (align === 'center' ? 0 : pad);
    const vcenter = (h) => y + (H - h) / 2;
    if (type === 'paper') {
      if (logo) {
        add(createImage({ id: logo.id, url: logo.url, original_url: logo.original_url || logo.url, width: logo.width, height: logo.height }, { x: bx, y: y + 2, width: Math.min(bw, (H - 4) * (logo.width / logo.height)), height: H - 4, fit: 'contain', role: 'logo' }));
        return;
      }
      const size = clamp(H * 0.5, 10, 22);
      txt('label', '{paper}', { x: bx, y: vcenter(size * 1.3), width: bw, height: size * 1.3, align, fontFamily: 'oswald', fontSize: size, color: band ? onColor : primary });
    } else if (type === 'paperTab') {
      const name = s.newspaperName || 'Paper';
      const size = clamp(H * 0.36, 9, 17);
      const th = Math.min(H * 0.62, size * 1.6);
      const tw = Math.min(bw, measure(name, size, '700', 'oswald') + 30);
      const tx = align === 'right' ? bx + bw - tw : bx;
      slant(tx, y, tw, th, primary, align === 'right');
      txt('label', '{paper}', { x: tx + 8, y: y + (th - size * 1.25) / 2, width: tw - 20, height: size * 1.3, fontFamily: 'oswald', fontSize: size, color: onColor, align: 'left' });
      txt('label', '{date}', { x: bx, y: y + th + 2, width: bw, height: 12, fontSize: 7.5, align, color: band ? onColor : '#333' });
    } else if (type === 'paperDate') {
      txt('label', '{paper}  •  {date}', { x: bx, y: vcenter(13), width: bw, height: 13, fontSize: 9, align, fontFamily: 'serif' });
    } else if (type === 'pageName') {
      const f = pickFont(section, 'oswald');
      const size = clamp(H * (cfg.size === 'small' ? 0.7 : 0.72), 11, 36);
      const lh = /[ऀ-ॿಀ-೿]/.test(section) ? 1.35 : 1.1;
      add(createText('sectionTitle', section, { x: bx, y: vcenter(size * lh), width: bw, height: size * lh, align, fontFamily: f, fontWeight: '700', fontSize: size, lineHeight: lh, color: band ? onColor : '#111', verticalAlign: 'middle' }));
    } else if (type === 'pageNameTab') {
      const f = pickFont(section, 'oswald');
      const size = clamp(H * 0.42, 10, 20);
      const lh = /[ऀ-ॿಀ-೿]/.test(section) ? 1.35 : 1.1;
      const th = Math.min(H - 6, size * lh + 8);
      const tw = Math.min(bw, measure(section, size, '700', f) + 34);
      const tx = align === 'right' ? bx + bw - tw : bx;
      slant(tx, vcenter(th), tw, th, primary, align === 'right');
      add(createText('sectionTitle', section, { x: tx + 8, y: vcenter(th), width: tw - 22, height: th, fontFamily: f, fontWeight: '700', fontSize: size, lineHeight: lh, color: onColor, verticalAlign: 'middle', align: 'left' }));
    } else if (type === 'nameDate') {
      const f = pickFont(section, 'oswald');
      const size = clamp(H * 0.42, 10, 20);
      const lh = /[ऀ-ॿಀ-೿]/.test(section) ? 1.35 : 1.1;
      add(createText('sectionTitle', section, { x: bx, y: y + 1, width: bw, height: size * lh, align, fontFamily: f, fontWeight: '700', fontSize: size, lineHeight: lh, color: ink }));
      txt('label', '{date}', { x: bx, y: y + 2 + size * lh, width: bw, height: 12, fontSize: 8, align, fontFamily: 'serif' });
    } else if (type === 'date') {
      txt('label', '{date}', { x: bx, y: vcenter(13), width: bw, height: 13, fontSize: 9, align, fontFamily: 'serif' });
    } else if (type === 'number') {
      const size = clamp(H * 0.95, 14, 52);
      txt('pageNumber', '{page2}', { x: bx, y: vcenter(size * 1.05), width: bw, height: size * 1.05, fontFamily: 'oswald', fontSize: size, lineHeight: 1, align, color: band ? onColor : primary });
    } else if (type === 'smallNumber') {
      txt('pageNumber', '{page}', { x: bx, y: vcenter(13), width: bw, height: 13, fontSize: 9.5, align, color: band ? onColor : primary });
    } else if (type === 'numberBox' || type === 'dateNumber') {
      const bh = clamp(H * 0.62, 13, 24);
      const bwid = bh * 1.5;
      const nx = align === 'left' ? bx : align === 'center' ? x + (w - bwid) / 2 : bx + bw - bwid - (band ? 8 : 0);
      add(createShape('rect', { x: nx, y: vcenter(bh), width: bwid, height: bh, fill: band ? '#ffffff' : primary, stroke: '', strokeWidth: 0, gradient: band ? null : grad(90) }));
      txt('pageNumber', '{page}', { x: nx, y: vcenter(bh) + (bh - bh * 0.62 * 1.2) / 2, width: bwid, height: bh * 0.62 * 1.2, fontSize: bh * 0.62, align: 'center', color: band ? primary : onColor });
      if (type === 'dateNumber') {
        const dw = bw - bwid - 8;
        txt('label', '{date}', { x: align === 'left' ? nx + bwid + 8 : bx, y: vcenter(13), width: dw, height: 13, fontSize: 9, fontFamily: 'serif', align: align === 'left' ? 'left' : 'right' });
      }
    } else if (type === 'bigNumberBox') {
      const bh = H;
      const bwid = H * 1.15;
      const nx = align === 'right' ? bx + bw - bwid : bx;
      add(createShape('rect', { x: nx, y, width: bwid, height: bh, fill: primary, stroke: '', strokeWidth: 0, gradient: grad(135) }));
      txt('pageNumber', '{page2}', { x: nx, y: y + (bh - bh * 0.66 * 1.05) / 2, width: bwid, height: bh * 0.66 * 1.05, fontFamily: 'oswald', fontSize: bh * 0.66, lineHeight: 1, align: 'center', color: onColor });
      const size = clamp(H * 0.4, 10, 20);
      const rest = bw - bwid - 12;
      if (logo) {
        add(createImage({ id: logo.id, url: logo.url, original_url: logo.original_url || logo.url, width: logo.width, height: logo.height }, { x: align === 'right' ? bx + bw - bwid - 12 - Math.min(rest, H * 2.5) : nx + bwid + 12, y: y + H * 0.2, width: Math.min(rest, H * 2.5), height: H * 0.6, fit: 'contain', role: 'logo' }));
      } else {
        txt('label', '{paper}', { x: align === 'right' ? bx : nx + bwid + 12, y: vcenter(size * 1.3), width: rest, height: size * 1.3, fontFamily: 'oswald', fontSize: size, color: primary, align: align === 'right' ? 'right' : 'left' });
      }
    }
  };

  // three columns: outer blocks get 38% each, centre 24% (wider centre for big page names)
  const bigCentre = ['pageName', 'paperDate', 'date'].includes(cfg.center);
  const sideW = W * (bigCentre ? 0.3 : 0.38);
  const centreW = W - sideW * 2;
  if (leftType && leftType !== 'none') block(leftType, X, sideW, 'left');
  if (cfg.center && cfg.center !== 'none') block(cfg.center, X + sideW, centreW, 'center');
  if (rightType && rightType !== 'none') block(rightType, X + W - sideW, sideW, 'right');
  top += H;

  // rule under the row
  const rule = cfg.rule || 'thin';
  if (rule === 'thin') { add(createShape('hline', { x: X, y: top + 1, width: W, height: 2, strokeWidth: 0.75, stroke: '#111' })); top += 7; }
  else if (rule === 'thick') { add(createShape('thickRule', { x: X, y: top + 1, width: W, height: 4, strokeWidth: 2.5, stroke: '#111' })); top += 9; }
  else if (rule === 'colour') { add(createShape('rect', { x: X, y: top + 2, width: W, height: 3, fill: primary, stroke: '', strokeWidth: 0, gradient: grad(90) })); top += 10; }
  else if (rule === 'double') { add(createShape('doubleRule', { x: X, y: top + 1, width: W, height: 6, strokeWidth: 0.75, stroke: '#111' })); top += 11; }
  else top += band ? 8 : 4;

  // second row: page name centred between coloured lines
  if (cfg.secondRow === 'centredName') {
    const f = pickFont(section, 'oswald');
    const size = 26;
    const lh = /[ऀ-ॿಀ-೿]/.test(section) ? 1.35 : 1.1;
    const rowH = size * lh;
    const tw = Math.min(W * 0.6, measure(section, size, '700', f) + 10);
    const cx = X + W / 2;
    add(createShape('rect', { x: X, y: top + rowH / 2 - 1.5, width: cx - tw / 2 - 14 - X, height: 3, fill: primary, stroke: '', strokeWidth: 0, gradient: grad(90) }));
    add(createShape('rect', { x: cx + tw / 2 + 14, y: top + rowH / 2 - 1.5, width: X + W - (cx + tw / 2 + 14), height: 3, fill: primary, stroke: '', strokeWidth: 0, gradient: grad(270) }));
    add(createText('sectionTitle', section, { x: cx - tw / 2, y: top, width: tw, height: rowH, align: 'center', fontFamily: f, fontWeight: '700', fontSize: size, lineHeight: lh, color: '#111', verticalAlign: 'middle' }));
    top += rowH + 8;
  }
  return top;
}
