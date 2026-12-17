// Inserting content onto the current page (click in sidebar or drag & drop onto canvas).
import { useEditor } from '../stores/editor';
import { toast } from '../stores/ui';
import { computeGeometry, mmToPx } from '@shared/pageSizes.js';
import { createText, createImage, createShape, createAd } from '@shared/elements.js';
import { buildArticleBlockAt } from '@shared/layoutEngine.js';
import { measurer } from '../lib/measure';

const geo = () => computeGeometry(useEditor.getState().settings);

/** Snap a page x coordinate to the nearest column start. */
function snapToColumn(g, x) {
  let best = g.columnXs[0];
  for (const cx of g.columnXs) if (Math.abs(cx - x) < Math.abs(best - x)) best = cx;
  return best;
}

function center(g, w, h) {
  return { x: g.contentX + (g.contentW - w) / 2, y: g.contentY + (g.contentH - h) / 2 };
}

export function insertArticle(article, pos) {
  const st = useEditor.getState();
  const g = geo();
  const span = Math.min(g.cols, st.placeSpan || 2);
  const x0 = pos ? snapToColumn(g, pos.x) : g.contentX;
  const col = g.columnXs.indexOf(x0);
  const fitSpan = Math.min(span, g.cols - col);
  const y = pos ? Math.max(g.contentY, pos.y) : g.contentY;
  const res = buildArticleBlockAt({ measurer, settings: st.settings, article, x: x0, y, span: fitSpan, maxHeight: g.contentY + g.contentH - y });
  if (!res.elements.length) return toast.warn('Not enough room here for this article. Drop it higher on the page or choose fewer columns.');
  st.addElements(res.elements);
  if (res.truncatedLines > 0) toast.warn(`${res.truncatedLines} lines of "${article.headline.slice(0, 40)}" did not fit below this point. Enlarge the column frames or use Auto Generate to continue it on another page.`);
}

export function insertHeadline(article, pos) {
  const g = geo();
  const w = g.spanWidth(Math.min(g.cols, 3));
  const el = createText('headline', article.headline, { width: w, height: 90, fontSize: 30, articleId: article.id });
  const p = pos || center(g, w, 90);
  useEditor.getState().addElements([{ ...el, x: p.x, y: p.y }]);
}

export function insertImage(media, pos) {
  const g = geo();
  const w = g.spanWidth(Math.min(g.cols, 2));
  const h = Math.round(w * (media.height / media.width));
  const el = createImage(media, { width: w, height: h });
  const p = pos || center(g, w, h);
  useEditor.getState().addElements([{ ...el, x: p.x, y: p.y }]);
}

export function adSizeOnPage(g, ad) {
  const H = g.contentH;
  const C = g.cols;
  switch (ad.size_type) {
    case 'full': return { w: g.contentW, h: H };
    case 'half': return { w: g.contentW, h: H / 2 };
    case 'quarter': return { w: g.spanWidth(Math.ceil(C / 2)), h: H / 2 };
    case 'banner-h': return { w: g.contentW, h: Math.max(60, H * 0.12) };
    case 'banner-v': return { w: g.spanWidth(C >= 8 ? 2 : 1), h: H };
    case 'classified': return { w: g.colW, h: Math.max(48, H * 0.11) };
    default: return { w: mmToPx(ad.width_mm || 90), h: mmToPx(ad.height_mm || 60) };
  }
}

export function insertAd(ad, pos) {
  const g = geo();
  const { w, h } = adSizeOnPage(g, ad);
  const el = createAd(ad, { width: w, height: h });
  const p = pos || { x: g.contentX + g.contentW - w, y: g.contentY + g.contentH - h };
  useEditor.getState().addElements([{ ...el, x: p.x, y: p.y }]);
}

const TEXT_SAMPLES = {
  headline: ['Headline goes here', { width: 3, height: 80 }],
  subheadline: ['A subheadline adds context to the story', { width: 3, height: 40 }],
  kicker: ['SECTION', { width: 2, height: 16 }],
  body: ['Body text. Double-click to edit. ಕನ್ನಡ ಮತ್ತು हिन्दी ಪಠ್ಯವನ್ನೂ ಬೆಂಬಲಿಸಲಾಗುತ್ತದೆ.', { width: 1, height: 160 }],
  byline: ['By Staff Reporter', { width: 2, height: 14 }],
  caption: ['Photo caption describing the image.', { width: 2, height: 22 }],
  quote: ['“A memorable quote from the story.”', { width: 2, height: 70 }],
  label: ['Text label', { width: 1, height: 18 }],
  jump: ['Continued on Page 2', { width: 1, height: 14 }],
  pageNumber: ['Page {page} of {pages}', { width: 1, height: 14 }],
  date: ['{date}', { width: 2, height: 14, role: 'label' }],
  masthead: ['{paper}', { width: 6, height: 70 }],
};

export function insertText(role, pos) {
  const g = geo();
  const [text, o] = TEXT_SAMPLES[role] || TEXT_SAMPLES.label;
  const w = g.spanWidth(Math.min(g.cols, o.width));
  const el = createText(o.role || role, text, { width: w, height: o.height });
  const p = pos || center(g, w, o.height);
  useEditor.getState().addElements([{ ...el, x: p.x, y: p.y }]);
}

export function insertShape(shape, pos) {
  const g = geo();
  const el = createShape(shape);
  if (['hline', 'thickRule', 'doubleRule'].includes(shape)) el.width = g.spanWidth(Math.min(g.cols, 3));
  const p = pos || center(g, el.width, el.height);
  useEditor.getState().addElements([{ ...el, x: p.x, y: p.y }]);
}

export function handleDrop(payload, pos) {
  const st = useEditor.getState();
  const { kind, id } = payload;
  if (kind === 'article') { const a = st.articles.find((x) => x.id === id); if (a) insertArticle(a, pos); }
  else if (kind === 'headline') { const a = st.articles.find((x) => x.id === id); if (a) insertHeadline(a, pos); }
  else if (kind === 'image') { const m = st.media.find((x) => x.id === id); if (m) { insertImage(m, pos); st.autoFitStories(); } }
  else if (kind === 'ad') { const a = st.ads.find((x) => x.id === id); if (a) { insertAd(a, pos); st.autoFitStories(); } }
  else if (kind === 'text') insertText(id, pos);
  else if (kind === 'shape') insertShape(id, pos);
}

export const dragPayload = (kind, id) => (e) => {
  e.dataTransfer.setData('application/x-epaper', JSON.stringify({ kind, id }));
  e.dataTransfer.effectAllowed = 'copy';
};
