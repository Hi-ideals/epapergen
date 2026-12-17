// Dedicated print renderer. Loaded by Puppeteer. Renders every page as absolutely
// positioned vector text (real fonts, embedded in the PDF), SVG shapes and high-res
// images — never a canvas screenshot. Text positions come from the same shared
// textLayout module the editor uses, so the PDF matches the editor exactly.
import { FONT_CSS_FILES, ensureFonts } from '/shared/fonts.js';
import { createMeasurer, layoutTextElement } from '/shared/textLayout.js';
import { layoutPageText } from '/shared/textFlow.js';
import { imageCropRect, adTextElements, pageVars, hasGradient, cssGradient, gradientLine, gradientStops, slantPoints } from '/shared/elements.js';
import { computeGeometry, PX_PER_MM } from '/shared/pageSizes.js';

const params = new URLSearchParams(location.search);
const token = params.get('token');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const px = (n) => `${Math.round(n * 1000) / 1000}px`;

function loadFontCss() {
  return Promise.all(FONT_CSS_FILES.map((f) => new Promise((resolve) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = `/fonts/${f}`;
    l.onload = resolve;
    l.onerror = resolve;
    document.head.appendChild(l);
  })));
}

function printImageUrl(src, displayWidthPx, dpi) {
  if (!src) return '';
  const m = /\/uploads\/([a-f0-9-]{36}(?:_web)?\.(?:jpg|png))$/.exec(src);
  if (!m) return src;
  const master = m[1].replace('_web', '');
  const w = Math.ceil((displayWidthPx * dpi) / 96);
  return `/media/print/${master}?w=${w}`;
}

function renderText(measurer, el, vars, offX = 0, offY = 0, given = null) {
  const lay = given || layoutTextElement(measurer, el, vars);
  const innerH = (Number(el.height) || 0) - (Number(el.padding) || 0);
  const parts = [];
  for (const line of lay.lines) {
    if (lay.offsetY + line.top > innerH - 0.5 && line !== lay.lines[0]) break; // overflowing lines are not printed
    for (const p of line.pieces) {
      const m = measurer.metrics(p.font, lay.fontSize);
      // same baseline as the editor canvas: lineTop + half-leading + ascent
      const half = (line.height - (m.ascent + m.descent)) / 2;
      parts.push(
        `<span style="position:absolute;left:${px(lay.offsetX + p.x)};top:${px(lay.offsetY + line.top + half)};` +
        `line-height:${px(m.ascent + m.descent)};font:${esc(p.font)};letter-spacing:${px(Number(el.letterSpacing) || 0)};` +
        `white-space:pre;${p.u ? 'text-decoration:underline;' : ''}">${esc(p.text)}</span>`,
      );
    }
  }
  // clip box is extended by half a line so descenders of the last line are never cut
  return `<div style="position:absolute;left:${px(offX)};top:${px(offY)};width:${px(el.width)};height:${px(el.height + lay.lineHeight * 0.5)};overflow:hidden;color:${esc(el.color || '#111')};">${parts.join('')}</div>`;
}

function renderImageBox(el, src, dpi) {
  const r = imageCropRect(el);
  const k = r.dw / r.sw;
  const pad = Number(el.padding) || 0;
  const url = printImageUrl(src, (el.naturalWidth || r.sw) * k, dpi);
  const radius = Number(el.cornerRadius) || 0;
  return `<div style="position:absolute;left:${px(pad)};top:${px(pad)};width:${px(el.width - pad * 2)};height:${px(el.height - pad * 2)};overflow:hidden;border-radius:${px(radius)};">` +
    `<img src="${esc(url)}" style="position:absolute;left:${px(r.dx - r.sx * k)};top:${px(r.dy - r.sy * k)};width:${px((el.naturalWidth || r.sw) * k)};height:${px((el.naturalHeight || r.sh) * k)};max-width:none;"></div>`;
}

function shapeSvg(el) {
  const w = el.width;
  const h = el.height;
  const sw = Number(el.strokeWidth) || 0;
  const stroke = el.stroke || 'none';
  let fill = el.fill || 'none';
  let defs = '';
  if (hasGradient(el.gradient)) {
    const gid = `g_${String(el.id).replace(/[^a-zA-Z0-9_]/g, '')}`;
    const l = gradientLine(w, h, el.gradient.angle ?? 90);
    defs = `<defs><linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}">${gradientStops(el.gradient).map(([o, c]) => `<stop offset="${o}" stop-color="${esc(c)}"/>`).join('')}</linearGradient></defs>`;
    fill = `url(#${gid})`;
  }
  const dash = el.dash ? `stroke-dasharray="${sw * 4} ${sw * 3}"` : '';
  let body = '';
  const s = el.shape;
  if (s === 'qr') {
    const mods = el.modules || [];
    const n = mods.length || 21;
    const cell = Math.min(w, h) / (n + 2);
    let path = '';
    mods.forEach((row, r) => { for (let q = 0; q < row.length; q++) if (row[q] === '1') path += `M${((q + 1) * cell).toFixed(3)} ${((r + 1) * cell).toFixed(3)}h${cell.toFixed(3)}v${cell.toFixed(3)}h-${cell.toFixed(3)}z`; });
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;left:0;top:0"><rect width="${w}" height="${h}" fill="#fff"/>${path ? `<path d="${path}" fill="#111" shape-rendering="crispEdges"/>` : ''}</svg>`;
  }
  if (s === 'ellipse') body = `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${Math.max(0, w / 2 - sw / 2)}" ry="${Math.max(0, h / 2 - sw / 2)}" fill="${fill}" stroke="${sw ? stroke : 'none'}" stroke-width="${sw}" ${dash}/>`;
  else if (s === 'hline' || s === 'thickRule') body = `<line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="${stroke}" stroke-width="${sw}" ${dash}/>`;
  else if (s === 'slant') body = `<polygon points="${slantPoints(w, h, el.flip).join(' ')}" fill="${fill}" stroke="${sw ? stroke : 'none'}" stroke-width="${sw}"/>`;
  else if (s === 'vline') body = `<line x1="${w / 2}" y1="0" x2="${w / 2}" y2="${h}" stroke="${stroke}" stroke-width="${sw}" ${dash}/>`;
  else if (s === 'doubleRule') body = `<line x1="0" y1="${h * 0.2}" x2="${w}" y2="${h * 0.2}" stroke="${stroke}" stroke-width="${sw}"/><line x1="0" y1="${h * 0.8}" x2="${w}" y2="${h * 0.8}" stroke="${stroke}" stroke-width="${sw}"/>`;
  else {
    const rr = s === 'roundRect' ? Number(el.cornerRadius) || 10 : Number(el.cornerRadius) || 0;
    body = `<rect x="${sw / 2}" y="${sw / 2}" width="${Math.max(0, w - sw)}" height="${Math.max(0, h - sw)}" rx="${rr}" fill="${fill}" stroke="${sw ? stroke : 'none'}" stroke-width="${sw}" ${dash}/>`;
  }
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="position:absolute;left:0;top:0;overflow:visible">${defs}${body}</svg>`;
}

function boxStyle(el) {
  const bw = Number(el.border?.width) || 0;
  const bg = hasGradient(el.gradient) ? cssGradient(el.gradient) : el.background;
  return `${bg ? `background:${esc(bg)};` : ''}${bw ? `box-shadow: inset 0 0 0 ${px(bw)} ${esc(el.border.color || '#111')};` : ''}`;
}

function renderElement(measurer, el, vars, dpi, offset, layouts) {
  if (el.visible === false || el.placeholder) return ''; // placeholders ("Upload your header image"…) are editor-only
  const wrap = (inner, extra = '') =>
    `<div style="position:absolute;left:${px(el.x + offset)};top:${px(el.y + offset)};width:${px(el.width)};height:${px(el.height)};` +
    `transform:rotate(${Number(el.rotation) || 0}deg);transform-origin:0 0;opacity:${el.opacity ?? 1};${extra}">${inner}</div>`;
  if (el.type === 'text') return wrap(renderText(measurer, el, vars, 0, 0, layouts?.get(el.id)), boxStyle(el));
  if (el.type === 'image') {
    if (!(el.printSrc || el.src)) return wrap('', 'background:#e2e8f0;');
    return wrap(renderImageBox(el, el.printSrc || el.src, dpi), boxStyle(el));
  }
  if (el.type === 'shape') return wrap(shapeSvg(el));
  if (el.type === 'ad') {
    const d = el.design || {};
    let inner = '';
    if (el.src) inner += renderImageBox({ ...el, padding: 0, crop: el.crop || { scale: 1, offsetX: 0.5, offsetY: 0.5 }, fit: el.fit || 'cover' }, el.printSrc || el.src, dpi);
    for (const t of adTextElements(el, measurer)) inner += renderText(measurer, t, vars, t.x, t.y);
    const bw = Number(el.border?.width) || 0;
    const adBg = el.src ? '#ffffff' : hasGradient(d.gradient) ? cssGradient(d.gradient) : d.background || '#fff';
    return wrap(inner, `background:${esc(adBg)};${bw ? `box-shadow: inset 0 0 0 ${px(bw)} ${esc(el.border.color || '#111')};` : ''}overflow:hidden;`);
  }
  return '';
}

function cropMarks(trimX, trimY, w, h, len, gap) {
  const lines = [];
  const L = (x1, y1, x2, y2) => lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#000" stroke-width="0.5"/>`);
  for (const [cx, sx] of [[trimX, -1], [trimX + w, 1]]) {
    for (const [cy, sy] of [[trimY, -1], [trimY + h, 1]]) {
      L(cx + sx * gap, cy, cx + sx * (gap + len), cy);
      L(cx, cy + sy * gap, cx, cy + sy * (gap + len));
    }
  }
  return lines.join('');
}

async function main() {
  const res = await fetch(`/api/print/data?token=${encodeURIComponent(token)}`);
  if (!res.ok) throw new Error(`print data ${res.status}`);
  const data = await res.json();
  await loadFontCss();
  await ensureFonts(document);
  const measurer = createMeasurer(document.createElement('canvas').getContext('2d'));
  const g = computeGeometry(data.project.settings);
  const opts = data.options || {};
  const dpi = Number(opts.dpi) || 300;
  const bleed = opts.includeBleed ? g.bleed : 0;
  const slug = opts.cropMarks ? 8 * PX_PER_MM : 0;
  const offset = bleed + slug;
  const W = g.pageW + offset * 2;
  const H = g.pageH + offset * 2;
  const style = document.createElement('style');
  style.textContent = `@page { size: ${W}px ${H}px; margin: 0 } html,body{margin:0;padding:0} .page{position:relative;width:${W}px;height:${H}px;overflow:hidden;page-break-after:always;break-after:page} .page:last-child{page-break-after:auto;break-after:auto}`;
  document.head.appendChild(style);

  const html = [];
  for (const page of data.pages) {
    const vars = pageVars(data.project, page.index, data.totalPages, data.articlePages);
    const bg = page.background || {};
    const pageBg = hasGradient(bg.gradient) ? cssGradient(bg.gradient) : bg.color || '#fff';
    const bgImg = bg.image ? `<img src="${esc(printImageUrl(bg.image, W, dpi))}" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;opacity:${bg.opacity ?? 1}">` : '';
    const layouts = layoutPageText(measurer, page.elements, vars); // same text flow (wrap + story threads) as the editor
    const els = page.elements.map((el) => renderElement(measurer, el, vars, dpi, offset, layouts)).join('');
    const marks = opts.cropMarks
      ? `<svg width="${W}" height="${H}" style="position:absolute;left:0;top:0">${cropMarks(offset, offset, g.pageW, g.pageH, 5 * PX_PER_MM, bleed + 1.5 * PX_PER_MM)}</svg>`
      : '';
    const paper = opts.cropMarks
      ? `<div style="position:absolute;left:${px(slug)};top:${px(slug)};width:${px(g.pageW + bleed * 2)};height:${px(g.pageH + bleed * 2)};background:${esc(pageBg)};overflow:hidden">${bgImg}</div>`
      : `<div style="position:absolute;inset:0;background:${esc(pageBg)}">${bgImg}</div>`;
    html.push(`<section class="page" data-page-id="${page.id}">${paper}${els}${marks}</section>`);
  }
  document.getElementById('root').innerHTML = html.join('');
  await Promise.all(Array.from(document.images).map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; }))));
  await document.fonts.ready;
  window.__PRINT_SIZE = { width: W, height: H, widthMm: W / PX_PER_MM, heightMm: H / PX_PER_MM, pages: data.pages.length };
  window.__PRINT_READY = true;
}

main().catch((e) => {
  console.error(e);
  window.__PRINT_ERROR = String(e?.message || e);
});
