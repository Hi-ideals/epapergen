// Real text measurement + line breaking on a CanvasRenderingContext2D.
// The SAME function produces line/word positions for:
//   - the Konva editor (draws pieces with fillText),
//   - the layout engine (heights, column splitting, pagination),
//   - the print renderer (absolutely positioned spans -> vector PDF text).
import { fontStack } from './fonts.js';

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = (s) => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s));

export function fontString({ fontFamily = 'serif', fontSize = 12, fontWeight = '400', italic = false }, piece = {}) {
  const weight = piece.b ? (Number(fontWeight) >= 700 ? '900' : '700') : String(fontWeight || '400');
  const style = piece.i || italic ? 'italic' : 'normal';
  return `${style} ${weight} ${Number(fontSize).toFixed(2)}px ${fontStack(fontFamily)}`;
}

export function createMeasurer(ctx) {
  const widthCache = new Map();
  const metricCache = new Map();
  const supportsLS = ctx && 'letterSpacing' in ctx;
  return {
    ctx,
    width(text, font, letterSpacing = 0) {
      const key = `${font}|${letterSpacing}|${text}`;
      let w = widthCache.get(key);
      if (w === undefined) {
        ctx.font = font;
        if (supportsLS) ctx.letterSpacing = `${letterSpacing}px`;
        w = ctx.measureText(text).width;
        if (!supportsLS && letterSpacing) w += letterSpacing * graphemes(text).length;
        if (widthCache.size > 60000) widthCache.clear();
        widthCache.set(key, w);
      }
      return w;
    },
    metrics(font, size) {
      let m = metricCache.get(font);
      if (!m) {
        ctx.font = font;
        const tm = ctx.measureText('Hg');
        const ascent = tm.fontBoundingBoxAscent ?? size * 0.92;
        const descent = tm.fontBoundingBoxDescent ?? size * 0.26;
        m = { ascent, descent };
        metricCache.set(font, m);
      }
      return m;
    },
    clear() {
      widthCache.clear();
      metricCache.clear();
    },
  };
}

/** Split paragraphs into measured words. A word = run of non-space pieces (may mix styles). */
export function tokenize(measurer, paragraphs, style) {
  const ls = Number(style.letterSpacing) || 0;
  return (paragraphs || []).map((p) => {
    const words = [];
    let cur = null;
    for (const run of p.runs || []) {
      const parts = String(run.text).split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          if (cur) {
            cur.spaceW = measurer.width(' ', fontString(style, run), ls);
            words.push(cur);
            cur = null;
          }
          continue;
        }
        const piece = { text: part, b: !!run.b, i: !!run.i, u: !!run.u };
        piece.font = fontString(style, piece);
        piece.w = measurer.width(part, piece.font, ls);
        if (!cur) cur = { pieces: [], w: 0, spaceW: 0, glue: false };
        cur.pieces.push(piece);
        cur.w += piece.w;
      }
    }
    if (cur) {
      cur.spaceW = measurer.width(' ', fontString(style), ls);
      words.push(cur);
    }
    return { words };
  });
}

export function breakLongWord(measurer, word, maxW, ls) {
  const frags = [];
  let cur = { pieces: [], w: 0, spaceW: 0, glue: true };
  for (const piece of word.pieces) {
    for (const g of graphemes(piece.text)) {
      const gw = measurer.width(g, piece.font, ls);
      if (cur.w + gw > maxW && cur.pieces.length) {
        frags.push(cur);
        cur = { pieces: [], w: 0, spaceW: 0, glue: true };
      }
      const last = cur.pieces[cur.pieces.length - 1];
      if (last && last.font === piece.font && last.u === piece.u) {
        last.text += g;
        last.w += gw;
      } else cur.pieces.push({ ...piece, text: g, w: gw });
      cur.w += gw;
    }
  }
  if (cur.pieces.length) frags.push(cur);
  frags[frags.length - 1].glue = word.glue;
  frags[frags.length - 1].spaceW = word.spaceW;
  // re-measure fragments as whole strings (shaping)
  for (const f of frags) {
    f.w = 0;
    for (const p of f.pieces) {
      p.w = measurer.width(p.text, p.font, ls);
      f.w += p.w;
    }
  }
  return frags;
}

/**
 * Lay out paragraphs inside a box of the given inner width.
 * style: { fontFamily, fontSize, fontWeight, italic, lineHeight, letterSpacing, align,
 *          indent, paraSpacing, firstParaContinues, lastParaContinues }
 */
/**
 * Alignment of one line.
 *   left | center | right
 *   justify          justified, last line left   ("Justify left")
 *   justify-center   justified, last line centred
 *   justify-right    justified, last line right  ("Justify right")
 *   justify-all      every line justified, the last one too
 * The last line of a frame whose paragraph continues in the next frame stays fully justified.
 */
export function lineAlignFor(align, isParaEnd, continues, gaps) {
  if (!align || !align.startsWith('justify')) return align || 'left';
  const last = align === 'justify-right' ? 'right' : align === 'justify-center' ? 'center' : 'left';
  if (gaps === 0) return align === 'justify-all' ? 'left' : (isParaEnd && !continues ? last : 'left');
  if (isParaEnd && !continues && align !== 'justify-all') return last;
  return 'justify';
}

export function layoutParagraphs(measurer, paragraphs, style, width) {
  const fontSize = Number(style.fontSize) || 12;
  const lineH = fontSize * (Number(style.lineHeight) || 1.2);
  const ls = Number(style.letterSpacing) || 0;
  const indent = Number(style.indent) || 0;
  const paraSpacing = Number(style.paraSpacing) || 0;
  const align = style.align || 'left';
  const baseFont = fontString(style);
  const { ascent, descent } = measurer.metrics(baseFont, fontSize);
  const baselineOffset = (lineH - (ascent + descent)) / 2 + ascent;
  const maxW = Math.max(4, width);

  const tokens = tokenize(measurer, paragraphs, style);
  const lines = [];
  let y = 0;
  tokens.forEach((para, pi) => {
    if (pi > 0) y += paraSpacing;
    const continued = pi === 0 && style.firstParaContinues;
    const paraIsLastAndContinues = pi === tokens.length - 1 && style.lastParaContinues;
    // expand long words lazily
    const words = [];
    for (const w of para.words) {
      if (w.w > maxW - (words.length === 0 && !continued ? indent : 0)) words.push(...breakLongWord(measurer, w, maxW, ls));
      else words.push(w);
    }
    para.words = words;
    if (!words.length) {
      lines.push({ paraIndex: pi, wordStart: 0, wordEnd: 0, top: y, height: lineH, baseline: y + baselineOffset, pieces: [], isParaEnd: true, width: 0 });
      y += lineH;
      return;
    }
    let i = 0;
    let firstLine = true;
    while (i < words.length) {
      const lineIndent = firstLine && !continued ? indent : 0;
      const avail = maxW - lineIndent;
      let natural = 0;
      let j = i;
      while (j < words.length) {
        const gap = j > i && !words[j - 1].glue ? words[j - 1].spaceW : 0;
        if (j > i && natural + gap + words[j].w > avail + 0.01) break;
        natural += gap + words[j].w;
        j++;
      }
      const isParaEnd = j >= words.length;
      const lineWords = words.slice(i, j);
      const gaps = lineWords.slice(0, -1).filter((w) => !w.glue).length;
      const lineAlign = lineAlignFor(align, isParaEnd, paraIsLastAndContinues, gaps);
      let x = lineIndent;
      let extra = 0;
      if (lineAlign === 'center') x += (avail - natural) / 2;
      else if (lineAlign === 'right') x += avail - natural;
      else if (lineAlign === 'justify') extra = (avail - natural) / gaps;
      const pieces = [];
      lineWords.forEach((w, k) => {
        for (const p of w.pieces) {
          pieces.push({ x, text: p.text, w: p.w, font: p.font, b: p.b, i: p.i, u: p.u });
          x += p.w;
        }
        if (k < lineWords.length - 1 && !w.glue) x += w.spaceW + extra;
      });
      lines.push({
        paraIndex: pi, wordStart: i, wordEnd: j, top: y, height: lineH, baseline: y + baselineOffset,
        pieces, isParaEnd, width: lineAlign === 'justify' ? avail : natural, firstOfPara: firstLine,
      });
      y += lineH;
      i = j;
      firstLine = false;
    }
  });
  return { lines, height: y, lineHeight: lineH, tokens, fontSize };
}

/** Rebuild paragraph data for lines [from, to) so a chunk can be placed in another frame. */
export function sliceLines(layout, from, to) {
  const { lines, tokens } = layout;
  const sel = lines.slice(from, to);
  if (!sel.length) return { paragraphs: [], firstParaContinues: false, lastParaContinues: false };
  const paragraphs = [];
  let curPara = null;
  let curIdx = -1;
  for (const line of sel) {
    if (line.paraIndex !== curIdx) {
      curPara = { runs: [] };
      paragraphs.push(curPara);
      curIdx = line.paraIndex;
    }
    const words = tokens[line.paraIndex].words;
    for (let k = line.wordStart; k < line.wordEnd; k++) {
      const w = words[k];
      if (curPara.runs.length) {
        const prevWord = words[k - 1];
        if (prevWord && !prevWord.glue) appendRun(curPara, ' ', prevWord.pieces[prevWord.pieces.length - 1]);
      }
      for (const p of w.pieces) appendRun(curPara, p.text, p);
    }
  }
  const first = sel[0];
  const last = sel[sel.length - 1];
  return {
    paragraphs,
    firstParaContinues: !first.firstOfPara,
    lastParaContinues: !last.isParaEnd,
  };
}

function appendRun(para, text, style) {
  const prev = para.runs[para.runs.length - 1];
  const b = !!style.b, i = !!style.i, u = !!style.u;
  if (prev && !!prev.b === b && !!prev.i === i && !!prev.u === u) prev.text += text;
  else para.runs.push({ text, ...(b ? { b } : {}), ...(i ? { i } : {}), ...(u ? { u } : {}) });
}

/** Replace {page} {pages} {date} {paper} {edition} tokens in paragraphs at render time. */
export function applyTokens(paragraphs, vars = {}) {
  if (!vars) return paragraphs;
  return (paragraphs || []).map((p) => ({
    ...p,
    runs: p.runs.map((r) => ({
      ...r,
      text: String(r.text)
        .replace(/\{artpage:(\d+)\}/g, (m, id) => (vars.artpage && vars.artpage[id] !== undefined ? String(vars.artpage[id]) : '–'))
        .replace(/\{(page2|page|pages|date|paper|edition|price|tagline|day|month|weekday|year|website)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m)),
    })),
  }));
}

/** Full layout of a text element (padding, tokens, overflow flag). */
export function layoutTextElement(measurer, el, vars) {
  const pad = Number(el.padding) || 0;
  const innerW = Math.max(4, (Number(el.width) || 10) - pad * 2);
  const paragraphs = applyTokens(el.paragraphs, vars);
  const layout = layoutParagraphs(measurer, paragraphs, el, innerW);
  const innerH = (Number(el.height) || 0) - pad * 2;
  let offsetY = pad;
  if (el.verticalAlign === 'middle') offsetY = pad + Math.max(0, (innerH - layout.height) / 2);
  else if (el.verticalAlign === 'bottom') offsetY = pad + Math.max(0, innerH - layout.height);
  return { ...layout, offsetX: pad, offsetY, overflow: layout.height > innerH + 0.5, innerW };
}
