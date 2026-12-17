// Page geometry shared by the editor, the layout engine and the print renderer.
// Internal unit: CSS pixels at 96 DPI (1in = 96px = 25.4mm). Puppeteer prints CSS px
// at exactly this ratio, so editor coordinates map 1:1 onto the PDF.

export const PX_PER_MM = 96 / 25.4;
export const mmToPx = (mm) => mm * PX_PER_MM;
export const pxToMm = (px) => px / PX_PER_MM;

export const PAGE_SIZES = {
  A3: { label: 'A3 (297 × 420 mm)', width: 297, height: 420 },
  A4: { label: 'A4 (210 × 297 mm)', width: 210, height: 297 },
  A5: { label: 'A5 (148 × 210 mm)', width: 148, height: 210 },
  TABLOID: { label: 'Tabloid (279.4 × 431.8 mm)', width: 279.4, height: 431.8 },
  BROADSHEET: { label: 'Broadsheet (381 × 578 mm)', width: 381, height: 578 },
  CUSTOM: { label: 'Custom', width: 297, height: 420 },
};

export const DEFAULT_SETTINGS = {
  pageSize: 'A3',
  customWidth: 297,
  customHeight: 420,
  orientation: 'portrait',
  margins: { top: 12, right: 10, bottom: 12, left: 10 }, // mm
  columns: 6,
  columnGap: 4, // mm
  bleed: 3, // mm
  safeArea: 5, // mm inside trim
  showGrid: true,
  showGuides: true,
  showBleed: true,
  snapToGrid: true,
  gridSize: 5, // mm
  header: { enabled: true, text: '' },
  footer: { enabled: true, text: '' },
  pageNumbers: { enabled: true, position: 'footer-center' },
  newspaperName: 'The Daily Chronicle',
  tagline: 'Truth • Integrity • Service',
  edition: 'Bengaluru Edition',
  issueDate: '',
  price: '₹ 5.00',
  language: 'en',
  baseFontSize: 9.5, // pt-ish px value used for body (px)
  mastheadStyle: 'classic', // front-page masthead template (see headers.js)
  innerHeaderStyle: 'rule', // inner-page running header template
  headerColors: { primary: '#0f1b33', secondary: '#2563eb', text: '#ffffff', gradient: true },
  // inner page top builder (used when innerHeaderStyle === 'builder')
  pageTop: {
    preset: 'newspaper',
    layout: { left: 'paperTab', center: 'pageName', right: 'number', size: 'large', band: false, rule: 'colour', secondRow: 'none', outer: false },
  },
  // masthead builder (used when mastheadStyle === 'builder')
  masthead: {
    preset: 'newspaper',
    layout: { top: 'headlines', left: 'picture', right: 'picture', under: 'none', bottom: 'info' },
    // title: newspaper name and/or logo image – both optional
    showText: true, showLogo: false, logoPosition: 'left', titleFont: 'oswald', titleColor: '', logo: null,
    // "Full header image" template: one uploaded picture is the whole masthead
    headerImage: null, // { id, url, original_url, width, height }
    headerImageWidth: 'content', // 'content' (between the margins) | 'page' (edge to edge)
    headerImageHeightMm: 0, // 0 = from the picture's proportions
    headerImageInner: false, // also use it as the top of inner pages
    // "Design your own" (free canvas) header: elements designed on the page, stored in page coordinates
    custom: { bottom: 0, elements: [] },
    data: {
      leftText: 'Price {price}\n{pages} Pages',
      rightText: '{edition}\n{website}',
      label: 'Your trusted daily',
      info: '{date}  |  {edition}  |  {pages} Pages  |  {price}',
      website: 'www.example.com',
      facebook: 'dailychronicle', x: 'dailychronicle', instagram: 'dailychronicle', youtube: '',
      weather: { city: 'Bengaluru', temp: '27°C', condition: 'partly', hi: '29°', lo: '19°' },
      qr: { text: 'https://www.example.com/epaper', modules: null, caption: 'Scan to read online' },
      leftImage: null, rightImage: null,
    },
  },
};

export function mergeSettings(s = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...s,
    margins: { ...DEFAULT_SETTINGS.margins, ...(s.margins || {}) },
    header: { ...DEFAULT_SETTINGS.header, ...(s.header || {}) },
    footer: { ...DEFAULT_SETTINGS.footer, ...(s.footer || {}) },
    pageNumbers: { ...DEFAULT_SETTINGS.pageNumbers, ...(s.pageNumbers || {}) },
    headerColors: { ...DEFAULT_SETTINGS.headerColors, ...(s.headerColors || {}) },
    pageTop: {
      ...DEFAULT_SETTINGS.pageTop,
      ...(s.pageTop || {}),
      layout: { ...DEFAULT_SETTINGS.pageTop.layout, ...(s.pageTop?.layout || {}) },
    },
    masthead: {
      ...DEFAULT_SETTINGS.masthead,
      ...(s.masthead || {}),
      layout: { ...DEFAULT_SETTINGS.masthead.layout, ...(s.masthead?.layout || {}) },
      // older projects stored titleMode 'logo' = logo instead of the name
      ...(s.masthead?.titleMode === 'logo' && s.masthead?.showLogo === undefined ? { showLogo: true, showText: false } : {}),
      data: {
        ...DEFAULT_SETTINGS.masthead.data,
        ...(s.masthead?.data || {}),
        weather: { ...DEFAULT_SETTINGS.masthead.data.weather, ...(s.masthead?.data?.weather || {}) },
        qr: { ...DEFAULT_SETTINGS.masthead.data.qr, ...(s.masthead?.data?.qr || {}) },
        // earlier default repeated the weekday ({date} already contains it)
        ...(s.masthead?.data?.info === '{weekday}, {date}  |  {edition}  |  {pages} Pages  |  {price}' ? { info: '{date}  |  {edition}  |  {pages} Pages  |  {price}' } : {}),
      },
    },
  };
}

export function pageDimensionsMm(settings) {
  const s = mergeSettings(settings);
  const base = s.pageSize === 'CUSTOM'
    ? { width: Number(s.customWidth) || 297, height: Number(s.customHeight) || 420 }
    : PAGE_SIZES[s.pageSize] || PAGE_SIZES.A3;
  let { width, height } = base;
  if (s.orientation === 'landscape' && height > width) [width, height] = [height, width];
  if (s.orientation === 'portrait' && width > height) [width, height] = [height, width];
  return { width, height };
}

/** Full page geometry in px. Header/footer bands are reserved inside the margins. */
export function computeGeometry(settings, opts = {}) {
  const s = mergeSettings(settings);
  const { width: wMm, height: hMm } = pageDimensionsMm(s);
  const pageW = mmToPx(wMm);
  const pageH = mmToPx(hMm);
  const m = {
    top: mmToPx(s.margins.top),
    right: mmToPx(s.margins.right),
    bottom: mmToPx(s.margins.bottom),
    left: mmToPx(s.margins.left),
  };
  const cols = Math.max(1, Math.min(12, parseInt(s.columns, 10) || 1));
  const gutter = mmToPx(s.columnGap);
  const contentX = m.left;
  const contentY = m.top;
  const contentW = pageW - m.left - m.right;
  const contentH = pageH - m.top - m.bottom;
  const colW = (contentW - gutter * (cols - 1)) / cols;
  const columnXs = Array.from({ length: cols }, (_, i) => contentX + i * (colW + gutter));
  return {
    settings: s,
    widthMm: wMm,
    heightMm: hMm,
    pageW,
    pageH,
    bleed: mmToPx(s.bleed),
    safe: mmToPx(s.safeArea),
    margins: m,
    cols,
    gutter,
    colW,
    columnXs,
    contentX,
    contentY,
    contentW,
    contentH,
    spanWidth: (span) => span * colW + (span - 1) * gutter,
    ...opts,
  };
}
