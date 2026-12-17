// One shared canvas measurer for the editor. The same shared modules run inside
// the print renderer, so text wraps identically on screen and in the PDF.
import { createMeasurer } from '@shared/textLayout.js';
import { ensureFonts } from '@shared/fonts.js';

const canvas = document.createElement('canvas');
export const measurer = createMeasurer(canvas.getContext('2d'));
measurer.version = 0;

let readyPromise = null;
export function fontsReady() {
  if (!readyPromise) {
    readyPromise = ensureFonts(document).then(() => {
      measurer.clear();
      measurer.version += 1;
      return true;
    });
  }
  return readyPromise;
}
