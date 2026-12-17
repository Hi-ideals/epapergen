// Font stacks. Every stack lists a Latin face first and then Kannada and Devanagari
// faces, so mixed English / ಕನ್ನಡ / हिन्दी text renders with real glyphs everywhere.
// The same @fontsource files are bundled in the editor and served to the print renderer,
// which guarantees identical measurement and wrapping in the editor and in the PDF.

export const FONT_FAMILIES = [
  { id: 'serif', label: 'Noto Serif (body)', stack: "'Noto Serif', 'Noto Serif Kannada', 'Noto Serif Devanagari', serif" },
  { id: 'sans', label: 'Noto Sans', stack: "'Noto Sans', 'Noto Sans Kannada', 'Noto Sans Devanagari', sans-serif" },
  { id: 'merriweather', label: 'Merriweather', stack: "'Merriweather', 'Noto Serif Kannada', 'Noto Serif Devanagari', serif" },
  { id: 'playfair', label: 'Playfair Display (headline)', stack: "'Playfair Display', 'Noto Serif Kannada', 'Noto Serif Devanagari', serif" },
  { id: 'oswald', label: 'Oswald (condensed)', stack: "'Oswald', 'Noto Sans Kannada', 'Noto Sans Devanagari', sans-serif" },
  { id: 'kannada-serif', label: 'Noto Serif Kannada', stack: "'Noto Serif Kannada', 'Noto Serif', 'Noto Serif Devanagari', serif" },
  { id: 'kannada-sans', label: 'Noto Sans Kannada', stack: "'Noto Sans Kannada', 'Noto Sans', 'Noto Sans Devanagari', sans-serif" },
  { id: 'kannada-display', label: 'Baloo Tamma 2 (Kannada display)', stack: "'Baloo Tamma 2', 'Noto Sans', 'Noto Sans Devanagari', sans-serif" },
  { id: 'hindi-serif', label: 'Noto Serif Devanagari', stack: "'Noto Serif Devanagari', 'Noto Serif', 'Noto Serif Kannada', serif" },
  { id: 'hindi-sans', label: 'Noto Sans Devanagari', stack: "'Noto Sans Devanagari', 'Noto Sans', 'Noto Sans Kannada', sans-serif" },
  { id: 'blackletter', label: 'UnifrakturMaguntia (masthead)', stack: "'UnifrakturMaguntia', 'Noto Serif Kannada', 'Noto Serif Devanagari', serif" },
];

export const fontStack = (id) => (FONT_FAMILIES.find((f) => f.id === id) || FONT_FAMILIES[0]).stack;

// Files served by the backend at /fonts/<package>/<file> for the print renderer.
export const FONT_CSS_FILES = [
  'noto-serif/400.css', 'noto-serif/700.css', 'noto-serif/400-italic.css', 'noto-serif/700-italic.css', 'noto-serif/900.css',
  'noto-sans/400.css', 'noto-sans/700.css', 'noto-sans/400-italic.css', 'noto-sans/700-italic.css',
  'merriweather/400.css', 'merriweather/700.css', 'merriweather/400-italic.css', 'merriweather/900.css',
  'playfair-display/400.css', 'playfair-display/700.css', 'playfair-display/900.css', 'playfair-display/400-italic.css', 'playfair-display/700-italic.css',
  'oswald/400.css', 'oswald/700.css',
  'noto-serif-kannada/400.css', 'noto-serif-kannada/700.css', 'noto-serif-kannada/900.css',
  'noto-sans-kannada/400.css', 'noto-sans-kannada/700.css',
  'baloo-tamma-2/400.css', 'baloo-tamma-2/700.css',
  'noto-serif-devanagari/400.css', 'noto-serif-devanagari/700.css', 'noto-serif-devanagari/900.css',
  'noto-sans-devanagari/400.css', 'noto-sans-devanagari/700.css',
  'unifrakturmaguntia/400.css',
];

const FACE_NAMES = [
  'Noto Serif', 'Noto Sans', 'Merriweather', 'Playfair Display', 'Oswald',
  'Noto Serif Kannada', 'Noto Sans Kannada', 'Baloo Tamma 2',
  'Noto Serif Devanagari', 'Noto Sans Devanagari', 'UnifrakturMaguntia',
];
const SAMPLE = 'AaBbĀā0123 ಕನ್ನಡ ಸುದ್ದಿ हिन्दी समाचार ₹“”';

/** Load every face/weight/style (all script subsets) before measuring text on a canvas. */
export async function ensureFonts(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc || !doc.fonts) return;
  const jobs = [];
  for (const name of FACE_NAMES) {
    for (const weight of ['400', '700', '900']) {
      for (const style of ['normal', 'italic']) {
        jobs.push(doc.fonts.load(`${style} ${weight} 16px "${name}"`, SAMPLE).catch(() => null));
      }
    }
  }
  await Promise.all(jobs);
  await doc.fonts.ready;
}
