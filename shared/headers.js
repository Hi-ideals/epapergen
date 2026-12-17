// Masthead (front page) and running-header (inner page) templates.
// Each builder returns chrome elements + the content area they leave free, so the
// layout engine and the editor's "apply header style" use exactly the same geometry.
import { computeGeometry } from './pageSizes.js';
import { fontString } from './textLayout.js';
import { createText, createShape } from './elements.js';
import { buildBuilderMasthead, buildImagePageTop } from './mastheadBuilder.js';
import { buildPageTop } from './pageTopBuilder.js';

export const MASTHEAD_STYLES = [
  { id: 'classic', name: 'Classic Blackletter', description: 'Traditional gothic nameplate, info strip and double rule.' },
  { id: 'modern', name: 'Modern Band', description: 'Bold condensed name on a full-width colour band, date and edition on the right.' },
  { id: 'banner', name: 'Gradient Banner', description: 'Centred serif name on a gradient banner with tagline and accent rule.' },
  { id: 'tabloid', name: 'Tabloid Block', description: 'Name in a strong colour block, date, edition and price stacked beside it.' },
  { id: 'elegant', name: 'Elegant Serif', description: 'Light Playfair name between fine rules with a spaced info line.' },
  { id: 'regional', name: 'Regional Display', description: 'Large rounded display name (great for ಕನ್ನಡ / हिन्दी titles) with a colour bar.' },
];

export const INNER_HEADER_STYLES = [
  { id: 'rule', name: 'Classic Rule', description: 'Paper name, section, date over a thick rule.' },
  { id: 'band', name: 'Colour Band', description: 'White text on a full-width colour / gradient band.' },
  { id: 'minimal', name: 'Big Section Title', description: 'Large accent section title on the left, details on the right.' },
  { id: 'boxed', name: 'Section Tab', description: 'Section name in a coloured tab with an accent rule.' },
];

const hasIndic = (s) => /[ಀ-೿ऀ-ॿ]/.test(s || '');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function pickFont(name, latin) {
  if (/[ಀ-೿]/.test(name)) return 'kannada-display';
  if (/[ऀ-ॿ]/.test(name)) return 'hindi-serif';
  return latin;
}

function fit(measurer, text, fontFamily, fontWeight, maxW, maxH) {
  const w = measurer.width(text, fontString({ fontFamily, fontSize: 100, fontWeight }));
  return clamp((100 * maxW) / Math.max(1, w), 10, maxH);
}

export function buildPageChrome({ measurer, settings, isFront, sectionTitle = '', accent = '#b91c1c', pageNumber = 2 }) {
  const g = computeGeometry(settings);
  const s = g.settings;
  const hc = s.headerColors || {};
  const primary = hc.primary || '#0f1b33';
  const secondary = hc.secondary || '#2563eb';
  const onColor = hc.text || '#ffffff';
  const grad = (angle = 90, colors = [primary, secondary]) => (hc.gradient ? { colors, angle } : null);
  const X = g.contentX;
  const W = g.contentW;
  let top = g.contentY;
  let bottom = g.contentY + g.contentH;
  const els = [];
  const add = (el) => { els.push({ ...el, chrome: true }); return el; };
  const label = (text, o) => add(createText(o.role || 'label', text, { fontSize: 7.5, fontFamily: 'sans', fontWeight: '700', height: 12, color: '#333', ...o }));
  const band = (x, y, w, h, angle, colors) => add(createShape('rect', { x, y, width: w, height: h, fill: primary, stroke: '', strokeWidth: 0, gradient: grad(angle, colors) }));
  const infoStrip = (y, color = '#333') => {
    label('{edition}', { x: X, y, width: W / 3, align: 'left', color });
    label('{date}', { x: X + W / 3, y, width: W / 3, align: 'center', color });
    label('{price}', { x: X + (2 * W) / 3, y, width: W / 3, align: 'right', color });
  };
  const name = s.newspaperName || 'Newspaper';
  const indic = hasIndic(name);
  const pageInHeader = s.pageNumbers?.enabled && s.pageNumbers?.position === 'header-right';
  const dateText = pageInHeader ? '{date}  |  Page {page}' : '{date}';

  if (isFront) {
    const style = s.mastheadStyle || 'classic';
    if (style === 'builder') {
      top = buildBuilderMasthead({ add, X, W, top, g, s, measurer, primary, secondary, onColor, grad });
    } else if (style === 'modern') {
      const Hb = clamp(g.contentH * 0.08, 64, 130);
      band(X, top, W, Hb, 90);
      const f = pickFont(name, 'oswald');
      const size = fit(measurer, name, f, '700', W * 0.6, Hb * (indic ? 0.55 : 0.72));
      add(createText('masthead', name, { x: X + 14, y: top, width: W * 0.64, height: Hb, fontFamily: f, fontWeight: '700', fontSize: size, align: 'left', color: onColor, verticalAlign: 'middle', lineHeight: indic ? 1.4 : 1.05 }));
      label('{date}', { x: X + W * 0.6, y: top + Hb / 2 - 15, width: W * 0.4 - 14, align: 'right', color: onColor, fontSize: 9.5, height: 14 });
      label('{edition}  •  {price}', { x: X + W * 0.6, y: top + Hb / 2 + 2, width: W * 0.4 - 14, align: 'right', color: onColor, fontWeight: '400', fontSize: 8.5, height: 14 });
      top += Hb + 4;
      if (s.tagline) { label('{tagline}', { x: X, y: top, width: W, fontFamily: 'serif', italic: true, fontWeight: '400', fontSize: 9, height: 13, color: '#444' }); top += 15; }
      add(createShape('hline', { x: X, y: top, width: W, height: 2, strokeWidth: 0.75, stroke: '#111' }));
      top += 9;
    } else if (style === 'banner') {
      infoStrip(top);
      top += 15;
      const f = pickFont(name, 'playfair');
      const size = fit(measurer, name, f, f === 'playfair' ? '900' : '700', W * 0.88, Math.min(96, g.contentH * 0.068));
      const nameH = size * (indic ? 1.5 : 1.36);
      const tagH = s.tagline ? 16 : 0;
      const Hb = nameH + tagH + 14;
      band(X, top, W, Hb, 135);
      add(createText('masthead', name, { x: X, y: top + 7, width: W, height: nameH, fontFamily: f, fontWeight: f === 'playfair' ? '900' : '700', fontSize: size, align: 'center', color: onColor, verticalAlign: 'middle', lineHeight: indic ? 1.4 : 1.1 }));
      if (s.tagline) label('{tagline}', { x: X, y: top + 7 + nameH, width: W, align: 'center', fontFamily: 'serif', italic: true, fontWeight: '400', fontSize: 9.5, height: 14, color: onColor, letterSpacing: 0.6 });
      top += Hb + 3;
      add(createShape('thickRule', { x: X, y: top, width: W, height: 4, strokeWidth: 3, stroke: secondary }));
      top += 12;
    } else if (style === 'tabloid') {
      const Hb = clamp(g.contentH * 0.085, 70, 140);
      const Wb = W * 0.5;
      band(X, top, Wb, Hb, 135);
      const f = pickFont(name, 'oswald');
      const size = fit(measurer, name, f, '700', Wb * 0.88, Hb * (indic ? 0.55 : 0.78));
      add(createText('masthead', name, { x: X, y: top, width: Wb, height: Hb, fontFamily: f, fontWeight: '700', fontSize: size, align: 'center', color: onColor, verticalAlign: 'middle', lineHeight: indic ? 1.4 : 1.02 }));
      const rx = X + Wb + 14;
      const rw = W - Wb - 14;
      label('{date}', { x: rx, y: top + 6, width: rw, align: 'right', fontSize: 12, height: 17, color: '#111' });
      label('{edition}', { x: rx, y: top + 26, width: rw, align: 'right', fontSize: 10, fontWeight: '400', height: 15, color: '#333' });
      label('{price}', { x: rx, y: top + 43, width: rw, align: 'right', fontSize: 11, height: 16, color: primary });
      if (s.tagline && Hb > 76) label('{tagline}', { x: rx, y: top + Hb - 18, width: rw, align: 'right', fontFamily: 'serif', italic: true, fontWeight: '400', fontSize: 9.5, height: 14, color: '#555' });
      top += Hb + 5;
      add(createShape('thickRule', { x: X, y: top, width: W, height: 5, strokeWidth: 4, stroke: primary }));
      top += 13;
    } else if (style === 'elegant') {
      add(createShape('hline', { x: X, y: top, width: W, height: 2, strokeWidth: 0.6, stroke: '#111' }));
      top += 4;
      label('{edition}   ·   {date}   ·   {price}', { x: X, y: top, width: W, align: 'center', fontSize: 7.5, letterSpacing: 1.6, fontWeight: '400', color: '#444' });
      top += 14;
      add(createShape('hline', { x: X, y: top, width: W, height: 2, strokeWidth: 0.6, stroke: '#111' }));
      top += 6;
      const f = pickFont(name, 'playfair');
      const size = fit(measurer, name, f, '400', W * 0.8, Math.min(100, g.contentH * 0.075));
      const nameH = size * (indic ? 1.5 : 1.36);
      add(createText('masthead', name, { x: X, y: top, width: W, height: nameH, fontFamily: f, fontWeight: '400', fontSize: size, align: 'center', color: primary, verticalAlign: 'middle', lineHeight: indic ? 1.4 : 1.1 }));
      top += nameH;
      if (s.tagline) { label('{tagline}', { x: X, y: top, width: W, align: 'center', fontFamily: 'playfair', italic: true, fontWeight: '400', fontSize: 10, height: 15, color: '#555' }); top += 17; }
      add(createShape('doubleRule', { x: X, y: top, width: W, height: 6, strokeWidth: 0.75, stroke: '#111' }));
      top += 14;
    } else if (style === 'regional') {
      const f = pickFont(name, 'kannada-display');
      const size = fit(measurer, name, f, '700', W * 0.85, Math.min(100, g.contentH * 0.075));
      const nameH = size * 1.45;
      add(createText('masthead', name, { x: X, y: top, width: W, height: nameH, fontFamily: f, fontWeight: '700', fontSize: size, align: 'center', color: primary, verticalAlign: 'middle', lineHeight: 1.35 }));
      top += nameH;
      if (s.tagline) { label('{tagline}', { x: X, y: top, width: W, align: 'center', fontFamily: 'kannada-sans', fontWeight: '400', fontSize: 9.5, height: 14, color: '#444' }); top += 16; }
      band(X, top, W, 6, 90, [secondary, primary, secondary]);
      top += 9;
      infoStrip(top);
      top += 14;
      add(createShape('hline', { x: X, y: top, width: W, height: 2, strokeWidth: 0.75, stroke: '#111' }));
      top += 9;
    } else {
      // classic
      infoStrip(top);
      top += 14;
      add(createShape('hline', { x: X, y: top, width: W, height: 2, strokeWidth: 0.75, stroke: '#111' }));
      top += 4;
      const f = indic ? pickFont(name, 'blackletter') : 'blackletter';
      const wAt100 = measurer.width(name, fontString({ fontFamily: f, fontSize: 100, fontWeight: f === 'blackletter' ? '400' : '700' }));
      const size = clamp((100 * W * 0.9) / Math.max(1, wAt100), 24, Math.min(110, g.contentH * 0.085));
      const mastH = size * (indic ? 1.45 : 1.12);
      add(createText('masthead', name, { x: X, y: top, width: W, height: mastH, fontSize: size, fontFamily: f, fontWeight: f === 'blackletter' ? '400' : '700', lineHeight: indic ? 1.4 : 1.08, verticalAlign: 'middle', color: '#111111' }));
      top += mastH + 1;
      if (s.tagline) { label('{tagline}', { x: X, y: top, width: W, height: 13, fontSize: 9, fontFamily: 'serif', italic: true, fontWeight: '400', align: 'center' }); top += 14; }
      add(createShape('thickRule', { x: X, y: top, width: W, height: 4, strokeWidth: 2.5, stroke: '#111' }));
      add(createShape('hline', { x: X, y: top + 4, width: W, height: 2, strokeWidth: 0.6, stroke: '#111' }));
      top += 12;
    }
  } else if (s.mastheadStyle === 'builder' && s.masthead?.layout?.mode === 'image' && s.masthead?.headerImageInner) {
    // the uploaded header picture (a bit lower) also tops the inner pages
    top = buildImagePageTop({ add, X, W, top, g, s });
  } else if (s.header?.enabled !== false && (s.innerHeaderStyle || 'rule') === 'builder') {
    top = buildPageTop({ add, X, W, top, s, measurer, primary, secondary, onColor, grad }, { pageNumber, section: sectionTitle || s.header?.text || 'NEWS' });
  } else if (s.header?.enabled !== false) {
    const section = s.header?.text || sectionTitle || 'NEWS';
    const style = s.innerHeaderStyle || 'rule';
    const sec = (o) => add(createText('sectionTitle', section, { fontFamily: 'sans', fontWeight: '700', letterSpacing: 1.2, height: 13, fontSize: 8, ...o }));
    if (style === 'band') {
      const h = 20;
      band(X, top, W, h, 90);
      label('{paper}', { x: X + 8, y: top + 4, width: W / 3, align: 'left', fontFamily: 'serif', italic: true, color: onColor, fontSize: 8.5 });
      sec({ x: X + W / 3, y: top + 3.5, width: W / 3, align: 'center', color: onColor, fontSize: 9.5, height: 14 });
      label(dateText, { role: pageInHeader ? 'pageNumber' : 'label', x: X + (2 * W) / 3 - 8, y: top + 4, width: W / 3, align: 'right', fontWeight: '400', color: onColor, fontSize: 8 });
      top += h + 8;
    } else if (style === 'minimal') {
      sec({ x: X, y: top, width: W * 0.6, align: 'left', fontFamily: 'oswald', fontSize: 16, height: 22, letterSpacing: 1.5, color: accent });
      label(`{paper}  |  ${dateText}`, { x: X + W * 0.4, y: top + 7, width: W * 0.6, align: 'right', fontWeight: '400', fontSize: 8, color: '#444' });
      top += 23;
      add(createShape('hline', { x: X, y: top, width: W, height: 2, strokeWidth: 0.75, stroke: '#111' }));
      top += 9;
    } else if (style === 'boxed') {
      const fs = 9.5;
      const tw = measurer.width(section, fontString({ fontFamily: 'sans', fontSize: fs, fontWeight: '700' })) + section.length * 1.2 + 26;
      band(X, top, tw, 20, 90);
      sec({ x: X, y: top + 3.5, width: tw, align: 'center', color: onColor, fontSize: fs, height: 14 });
      label(`{paper}  |  ${dateText}`, { x: X + tw + 10, y: top + 6, width: W - tw - 10, align: 'right', fontWeight: '400', fontSize: 8, color: '#444' });
      top += 20;
      add(createShape('thickRule', { x: X, y: top, width: W, height: 4, strokeWidth: 2.5, stroke: primary }));
      top += 11;
    } else {
      const h = 13;
      label('{paper}', { x: X, y: top, width: W / 3, align: 'left', fontFamily: 'serif', italic: true, fontSize: 8, color: '#222', height: h });
      sec({ x: X + W / 3, y: top, width: W / 3, align: 'center', color: accent });
      label(dateText, { role: pageInHeader ? 'pageNumber' : 'label', x: X + (2 * W) / 3, y: top, width: W / 3, align: 'right', fontWeight: '400', fontSize: 8, color: '#222', height: h });
      top += h + 1;
      add(createShape('thickRule', { x: X, y: top, width: W, height: 4, strokeWidth: 2, stroke: '#111' }));
      top += 10;
    }
  }

  const wantPageNo = s.pageNumbers?.enabled !== false && s.pageNumbers?.position !== 'header-right';
  if (s.footer?.enabled !== false || wantPageNo) {
    const fy = bottom - 12;
    add(createShape('hline', { x: X, y: fy - 4, width: W, height: 2, strokeWidth: 0.6, stroke: '#111' }));
    if (s.footer?.enabled !== false) {
      add(createText('label', s.footer?.text || '{paper}  •  {edition}', { x: X, y: fy, width: W / 2, height: 12, fontSize: 7, fontFamily: 'sans', color: '#555' }));
    }
    if (wantPageNo) {
      const pos = s.pageNumbers?.position || 'footer-center';
      const align = pos === 'footer-left' ? 'left' : pos === 'footer-right' ? 'right' : 'center';
      add(createText('pageNumber', '{page}', { x: X, y: fy, width: W, height: 12, align, ...(align === 'left' ? { x: X + W / 2, width: W / 2, align: 'right' } : {}) }));
    }
    bottom = fy - 10;
  }
  return { elements: els, top, bottom };
}
