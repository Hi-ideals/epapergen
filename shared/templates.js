// System newspaper templates. Each template configures:
//  - style: fonts, accent colour, section title, background
//  - columns: optional column-count override
//  - mode: 'news' (article flow) | 'gallery' (photo grid) | 'ads' (advertisement packing)
//  - categories: optional category-slug filter
//  - slots: modular page plan used by Template-Based Layout (fractions of the content area,
//           snapped to the column grid). Pages after the first continue with automatic flow.

export const SYSTEM_TEMPLATES = [
  {
    slug: 'front-page', name: 'Front Page', category: 'front',
    description: 'Masthead, dominant lead story with photo, secondary column and three lower stories.',
    config: {
      mode: 'news', front: true,
      style: { headlineFont: 'playfair', bodyFont: 'serif', accent: '#b91c1c', sectionTitle: '' },
      slots: [
        { x0: 0, x1: 0.67, y0: 0, y1: 0.58, role: 'lead' },
        { x0: 0.67, x1: 1, y0: 0, y1: 0.58, role: 'story' },
        { x0: 0, x1: 0.34, y0: 0.58, y1: 1, role: 'story' },
        { x0: 0.34, x1: 0.67, y0: 0.58, y1: 1, role: 'story' },
        { x0: 0.67, x1: 1, y0: 0.58, y1: 1, role: 'story' },
      ],
    },
  },
  {
    slug: 'standard-news', name: 'Standard News Page', category: 'inner',
    description: 'Two top stories and three lower stories on the project column grid.',
    config: {
      mode: 'news',
      style: { headlineFont: 'playfair', bodyFont: 'serif', accent: '#1e3a8a', sectionTitle: 'NEWS' },
      slots: [
        { x0: 0, x1: 0.5, y0: 0, y1: 0.5, role: 'lead' },
        { x0: 0.5, x1: 1, y0: 0, y1: 0.5, role: 'story' },
        { x0: 0, x1: 0.34, y0: 0.5, y1: 1, role: 'story' },
        { x0: 0.34, x1: 0.67, y0: 0.5, y1: 1, role: 'story' },
        { x0: 0.67, x1: 1, y0: 0.5, y1: 1, role: 'story' },
      ],
    },
  },
  {
    slug: 'two-column', name: 'Two-Column Layout', category: 'inner',
    description: 'Wide two-column page: full-width lead and two stories below.',
    config: {
      mode: 'news', columns: 2,
      style: { headlineFont: 'serif', bodyFont: 'serif', accent: '#1e3a8a', sectionTitle: '' },
      slots: [
        { x0: 0, x1: 1, y0: 0, y1: 0.45, role: 'lead' },
        { x0: 0, x1: 0.5, y0: 0.45, y1: 1, role: 'story' },
        { x0: 0.5, x1: 1, y0: 0.45, y1: 1, role: 'story' },
      ],
    },
  },
  {
    slug: 'three-column', name: 'Three-Column Layout', category: 'inner',
    description: 'Three columns: two-column lead with sidebar story, three stories below.',
    config: {
      mode: 'news', columns: 3,
      style: { headlineFont: 'playfair', bodyFont: 'serif', accent: '#1e3a8a', sectionTitle: '' },
      slots: [
        { x0: 0, x1: 0.67, y0: 0, y1: 0.5, role: 'lead' },
        { x0: 0.67, x1: 1, y0: 0, y1: 0.5, role: 'story' },
        { x0: 0, x1: 0.34, y0: 0.5, y1: 1, role: 'story' },
        { x0: 0.34, x1: 0.67, y0: 0.5, y1: 1, role: 'story' },
        { x0: 0.67, x1: 1, y0: 0.5, y1: 1, role: 'story' },
      ],
    },
  },
  {
    slug: 'four-column', name: 'Four-Column Layout', category: 'inner',
    description: 'Four columns: two half-width top stories, four single-column stories below.',
    config: {
      mode: 'news', columns: 4,
      style: { headlineFont: 'playfair', bodyFont: 'serif', accent: '#1e3a8a', sectionTitle: '' },
      slots: [
        { x0: 0, x1: 0.5, y0: 0, y1: 0.48, role: 'lead' },
        { x0: 0.5, x1: 1, y0: 0, y1: 0.48, role: 'story' },
        { x0: 0, x1: 0.25, y0: 0.48, y1: 1, role: 'story' },
        { x0: 0.25, x1: 0.5, y0: 0.48, y1: 1, role: 'story' },
        { x0: 0.5, x1: 0.75, y0: 0.48, y1: 1, role: 'story' },
        { x0: 0.75, x1: 1, y0: 0.48, y1: 1, role: 'story' },
      ],
    },
  },
  {
    slug: 'editorial', name: 'Editorial Page', category: 'special', categories: ['editorial', 'opinion'],
    description: 'Editorial column on the left, opinion pieces in larger, image-light typography.',
    config: {
      mode: 'news', categories: ['editorial', 'opinion'], imagePolicy: 'small',
      style: { headlineFont: 'serif', headlineItalic: true, bodyFont: 'merriweather', bodySize: 10.2, accent: '#7c2d12', sectionTitle: 'EDITORIAL & OPINION' },
      slots: [
        { x0: 0, x1: 0.34, y0: 0, y1: 1, role: 'lead' },
        { x0: 0.34, x1: 1, y0: 0, y1: 0.5, role: 'story' },
        { x0: 0.34, x1: 0.67, y0: 0.5, y1: 1, role: 'story' },
        { x0: 0.67, x1: 1, y0: 0.5, y1: 1, role: 'story' },
      ],
    },
  },
  {
    slug: 'sports', name: 'Sports Page', category: 'special', categories: ['sports'],
    description: 'Bold condensed headlines and big action photos for sports coverage.',
    config: {
      mode: 'news', categories: ['sports'],
      style: { headlineFont: 'oswald', bodyFont: 'serif', accent: '#15803d', sectionTitle: 'SPORTS', headlineScale: 1.1 },
      slots: [
        { x0: 0, x1: 1, y0: 0, y1: 0.5, role: 'lead' },
        { x0: 0, x1: 0.5, y0: 0.5, y1: 1, role: 'story' },
        { x0: 0.5, x1: 1, y0: 0.5, y1: 1, role: 'story' },
      ],
    },
  },
  {
    slug: 'business', name: 'Business Page', category: 'inner', categories: ['business'],
    description: 'Business & economy page on salmon newsprint with sans-serif headlines.',
    config: {
      mode: 'news', categories: ['business'],
      style: { headlineFont: 'sans', bodyFont: 'serif', accent: '#c2410c', sectionTitle: 'BUSINESS', background: '#fbeee4' },
      slots: [
        { x0: 0, x1: 0.67, y0: 0, y1: 0.5, role: 'lead' },
        { x0: 0.67, x1: 1, y0: 0, y1: 0.5, role: 'story' },
        { x0: 0, x1: 0.5, y0: 0.5, y1: 1, role: 'story' },
        { x0: 0.5, x1: 1, y0: 0.5, y1: 1, role: 'story' },
      ],
    },
  },
  {
    slug: 'advertisement', name: 'Advertisement Page', category: 'special',
    description: 'Packs all project advertisements (full, half, quarter, banners, classifieds) onto pages.',
    config: { mode: 'ads', style: { headlineFont: 'oswald', bodyFont: 'sans', accent: '#b91c1c', sectionTitle: 'ADVERTISEMENTS' } },
  },
  {
    slug: 'photo-gallery', name: 'Photo Gallery Page', category: 'special',
    description: 'Justified photo grid built from article featured and additional images with captions.',
    config: { mode: 'gallery', style: { headlineFont: 'playfair', bodyFont: 'sans', accent: '#1e3a8a', sectionTitle: 'PICTURE GALLERY' } },
  },
];

// ------------------------------------------------------------------------------------
// Ready-made modular pages. Slots are written in 6-column units (c0..c1) and fractions of
// the content height (y0..y1); the engine snaps them to the project's column grid.
// Roles: lead | story | photo | ad | fullAd | classified | briefs (column) | nib (strip) | box
const S = (c0, c1, y0, y1, role = 'story', extra = {}) => ({ x0: c0 / 6, x1: c1 / 6, y0, y1, role, ...extra });
const tpl = (slug, name, category, description, slots, extra = {}) => ({
  slug, name, category, description,
  config: { mode: 'news', front: category === 'front', style: { headlineFont: 'playfair', bodyFont: 'serif', accent: '#b91c1c', sectionTitle: '', ...(extra.style || {}) }, slots, ...(extra.config || {}) },
});

SYSTEM_TEMPLATES.push(
  // ---------------------------------------------------------------- front pages
  tpl('front-lead5-quarter', 'Front: lead + 5 stories + quarter ad', 'front', 'Big lead with photo, five stories and a quarter-page advertisement.', [
    S(0, 4, 0, 0.46, 'lead'), S(4, 6, 0, 0.46), S(0, 2, 0.46, 0.72), S(2, 4, 0.46, 0.72), S(4, 6, 0.46, 0.72), S(0, 3, 0.72, 1), S(3, 6, 0.72, 1, 'ad'),
  ]),
  tpl('front-lead6', 'Front: lead + 6 stories', 'front', 'Lead story, two stacked stories on the right and four below.', [
    S(0, 4, 0, 0.5, 'lead'), S(4, 6, 0, 0.25), S(4, 6, 0.25, 0.5), S(0, 2, 0.5, 1), S(2, 4, 0.5, 1), S(4, 6, 0.5, 0.75), S(4, 6, 0.75, 1),
  ]),
  tpl('front-lead2-half', 'Front: lead + 2 stories + half-page ad', 'front', 'Lead and two stories above a half-page advertisement.', [
    S(0, 4, 0, 0.5, 'lead'), S(4, 6, 0, 0.25), S(4, 6, 0.25, 0.5), S(0, 6, 0.5, 1, 'ad'),
  ]),
  tpl('front-2top-photo', 'Front: 2 top stories + photo + 4 more', 'front', 'Two top stories, a big news photo and four more stories.', [
    S(0, 3, 0, 0.45, 'lead'), S(3, 6, 0, 0.45), S(0, 2, 0.45, 0.75, 'photo'), S(2, 4, 0.45, 0.75), S(4, 6, 0.45, 0.75), S(0, 3, 0.75, 1), S(3, 6, 0.75, 1),
  ]),
  tpl('front-fullwidth', 'Front: full-width lead + 3 stories + ad', 'front', 'Lead across the whole page, three stories and a bottom banner ad.', [
    S(0, 6, 0, 0.45, 'lead'), S(0, 2, 0.45, 0.82), S(2, 4, 0.45, 0.82), S(4, 6, 0.45, 0.82), S(0, 6, 0.82, 1, 'ad'),
  ]),
  tpl('front-lead-side', 'Front: lead + side column + 5 stories', 'front', 'Lead story, a briefs column on the right and five stories.', [
    S(0, 5, 0, 0.45, 'lead'), S(5, 6, 0, 1, 'briefs'), S(0, 2, 0.45, 0.72), S(2, 5, 0.45, 0.72), S(0, 2, 0.72, 1), S(2, 3, 0.72, 1), S(3, 5, 0.72, 1),
  ]),
  tpl('front-3big-nib', 'Front: 3 big stories + news-in-brief strip + ad', 'front', 'Three big stories, a news-in-brief strip and a bottom ad.', [
    S(0, 3, 0, 0.42, 'lead'), S(3, 6, 0, 0.42), S(0, 6, 0.42, 0.66), S(0, 6, 0.66, 0.82, 'nib'), S(0, 6, 0.82, 1, 'ad'),
  ]),
  tpl('front-briefs-lead', 'Front: briefs column + lead + 4 stories', 'front', 'A briefs column on the left, lead story and four stories.', [
    S(0, 1, 0, 1, 'briefs'), S(1, 6, 0, 0.48, 'lead'), S(1, 3, 0.48, 0.75), S(3, 6, 0.48, 0.75), S(1, 4, 0.75, 1), S(4, 6, 0.75, 1),
  ]),
  // ---------------------------------------------------------------- inner pages
  tpl('inner-6', 'Inner: 6 stories', 'inner', 'Six stories of different sizes.', [
    S(0, 4, 0, 0.4, 'lead'), S(4, 6, 0, 0.4), S(0, 2, 0.4, 0.7), S(2, 4, 0.4, 0.7), S(4, 6, 0.4, 1), S(0, 4, 0.7, 1),
  ]),
  tpl('inner-7-city', 'Inner: 7 stories (city news)', 'inner', 'Seven stories, city news first.', [
    S(0, 3, 0, 0.38, 'lead'), S(3, 6, 0, 0.38), S(0, 2, 0.38, 0.69), S(2, 4, 0.38, 0.69), S(4, 6, 0.38, 0.69), S(0, 3, 0.69, 1), S(3, 6, 0.69, 1),
  ], { style: { sectionTitle: 'CITY' }, config: { categories: ['city', 'state'] } }),
  tpl('inner-4-quarter', 'Inner: 4 stories + quarter ad', 'inner', 'Four stories and a quarter-page advertisement.', [
    S(0, 4, 0, 0.5, 'lead'), S(4, 6, 0, 0.5), S(0, 3, 0.5, 1), S(3, 6, 0.5, 0.72), S(3, 6, 0.72, 1, 'ad'),
  ]),
  tpl('inner-2-half', 'Inner: 2 stories + half-page ad', 'inner', 'Two stories above a half-page advertisement.', [
    S(0, 4, 0, 0.5, 'lead'), S(4, 6, 0, 0.5), S(0, 6, 0.5, 1, 'ad'),
  ]),
  tpl('inner-9-short', 'Inner: 9 short stories', 'inner', 'A 3 × 3 grid of short stories.', [
    S(0, 2, 0, 0.33, 'lead'), S(2, 4, 0, 0.33), S(4, 6, 0, 0.33), S(0, 2, 0.33, 0.66), S(2, 4, 0.33, 0.66), S(4, 6, 0.33, 0.66), S(0, 2, 0.66, 1), S(2, 4, 0.66, 1), S(4, 6, 0.66, 1),
  ]),
  tpl('inner-3-2ads', 'Inner: 3 stories + 2 ads', 'inner', 'Three stories with two advertisements at the bottom.', [
    S(0, 4, 0, 0.5, 'lead'), S(4, 6, 0, 0.5), S(0, 6, 0.5, 0.74), S(0, 3, 0.74, 1, 'ad'), S(3, 6, 0.74, 1, 'ad'),
  ]),
  tpl('inner-5-rashifal', 'Inner: 5 stories + rashifal / rates box', 'inner', 'Five stories and a framed box for rashifal (horoscope) or market rates.', [
    S(0, 4, 0, 0.45, 'lead'), S(4, 6, 0, 0.45), S(0, 2, 0.45, 1), S(2, 4, 0.45, 0.72), S(2, 4, 0.72, 1), S(4, 6, 0.45, 1, 'box', { title: 'RASHIFAL', category: 'rashifal' }),
  ]),
  tpl('inner-rates-business', 'Inner: rates column + 4 stories (business)', 'inner', 'A rates column (gold, silver, fuel, markets) and four business stories.', [
    S(0, 1, 0, 1, 'box', { title: "TODAY'S RATES", category: 'rates' }), S(1, 6, 0, 0.5, 'lead'), S(1, 3, 0.5, 1), S(3, 6, 0.5, 0.75), S(3, 6, 0.75, 1),
  ], { style: { headlineFont: 'sans', accent: '#c2410c', sectionTitle: 'BUSINESS' }, config: { categories: ['business'] } }),
  tpl('inner-briefs-6', 'Inner: briefs column + 6 stories', 'inner', 'A briefs column on the left and six stories.', [
    S(0, 1, 0, 1, 'briefs'), S(1, 4, 0, 0.4, 'lead'), S(4, 6, 0, 0.4), S(1, 3, 0.4, 0.7), S(3, 6, 0.4, 0.7), S(1, 4, 0.7, 1), S(4, 6, 0.7, 1),
  ]),
  tpl('inner-4cols-ad', 'Inner: 4 equal columns + bottom ad', 'inner', 'Four equal single-column stories above a full-width ad.', [
    { x0: 0, x1: 0.25, y0: 0, y1: 0.7, role: 'lead' }, { x0: 0.25, x1: 0.5, y0: 0, y1: 0.7, role: 'story' }, { x0: 0.5, x1: 0.75, y0: 0, y1: 0.7, role: 'story' }, { x0: 0.75, x1: 1, y0: 0, y1: 0.7, role: 'story' },
    { x0: 0, x1: 1, y0: 0.7, y1: 1, role: 'ad' },
  ], { config: { columns: 4 } }),
  tpl('inner-big-side', 'Inner: big story with side column + 4 stories', 'inner', 'A big story, a narrow side column of briefs and four stories.', [
    S(0, 5, 0, 0.5, 'lead'), S(5, 6, 0, 1, 'briefs'), S(0, 2, 0.5, 0.75), S(2, 5, 0.5, 0.75), S(0, 2, 0.75, 1), S(2, 5, 0.75, 1),
  ]),
  tpl('inner-briefs-full', 'Inner: briefs column + 6 stories (full-width top and bottom)', 'inner', 'Full-width stories top and bottom with a briefs column between.', [
    S(0, 6, 0, 0.3, 'lead'), S(0, 1, 0.3, 0.75, 'briefs'), S(1, 3, 0.3, 0.53), S(3, 6, 0.3, 0.53), S(1, 3, 0.53, 0.75), S(3, 6, 0.53, 0.75), S(0, 6, 0.75, 1),
  ]),
  tpl('inner-briefs-7', 'Inner: briefs column + 7 stories', 'inner', 'Seven stories and a briefs column on the right.', [
    S(5, 6, 0, 1, 'briefs'), S(0, 3, 0, 0.35, 'lead'), S(3, 5, 0, 0.35), S(0, 2, 0.35, 0.65), S(2, 5, 0.35, 0.65), S(0, 2, 0.65, 1), S(2, 5, 0.65, 0.83), S(2, 5, 0.83, 1),
  ]),
  // ---------------------------------------------------------------- special pages
  tpl('classifieds', 'Classifieds / 8 ads', 'special', 'Eight classified advertisement boxes in a grid.', [
    S(0, 3, 0, 0.25, 'classified'), S(3, 6, 0, 0.25, 'classified'), S(0, 3, 0.25, 0.5, 'classified'), S(3, 6, 0.25, 0.5, 'classified'),
    S(0, 3, 0.5, 0.75, 'classified'), S(3, 6, 0.5, 0.75, 'classified'), S(0, 3, 0.75, 1, 'classified'), S(3, 6, 0.75, 1, 'classified'),
  ], { style: { sectionTitle: 'CLASSIFIEDS' } }),
  tpl('full-page-ad', 'Full-page ad', 'special', 'One advertisement filling the whole page.', [S(0, 6, 0, 1, 'fullAd')], { style: { sectionTitle: 'ADVERTISEMENT' } }),
);

export const findSystemTemplate = (slug) => SYSTEM_TEMPLATES.find((t) => t.slug === slug);
