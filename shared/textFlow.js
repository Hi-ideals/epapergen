// Page-level text flow: text wrap around images/ads + threaded story frames.
//
// - Every text frame (element type 'text') is laid out here for the editor AND the PDF.
// - Frames sharing a `threadId` form one story: text runs from frame 0 to frame 1 …
//   (ordered by `threadIndex`), so lines pushed out of one column continue in the next.
// - Elements with text wrap (images and ads by default, shapes when `wrap: true`)
//   carve their bounding box (+ `wrapOffset`) out of every frame they overlap; each line
//   uses the widest free segment, so text runs beside, above or below the picture.
//
// Result: Map(elementId -> layout) with the same shape as layoutTextElement():
//   { lines:[{top,height,baseline,pieces:[{x,text,w,font,b,i,u}]}], offsetX, offsetY,
//     lineHeight, fontSize, overflow, height }
import { tokenize, fontString, layoutTextElement, applyTokens, breakLongWord, lineAlignFor } from './textLayout.js';

export const DEFAULT_WRAP_OFFSET = 6;

export function wrapsText(e) {
  if (e.visible === false || e.chrome) return false;
  if (e.type === 'image' || e.type === 'ad') return e.wrap !== false;
  if (e.type === 'shape') return e.wrap === true;
  return false;
}

/** Remove [a,b) from a list of free segments. */
function subtract(segs, a, b) {
  const out = [];
  for (const [s, e] of segs) {
    if (b <= s || a >= e) { out.push([s, e]); continue; }
    if (a > s) out.push([s, a]);
    if (b < e) out.push([b, e]);
  }
  return out;
}

const textOf = (el) => (el.threadId && Array.isArray(el.threadParagraphs) ? el.threadParagraphs : el.paragraphs) || [];

/**
 * Flow one story through its frames.
 * frames: [{ el, innerW, innerH, excl: [{x0,x1,y0,y1}] }] in frame-local coordinates.
 */
export function flowThread(measurer, frames, paragraphs, style) {
  const fontSize = Number(style.fontSize) || 12;
  const lh = fontSize * (Number(style.lineHeight) || 1.2);
  const ls = Number(style.letterSpacing) || 0;
  const indent = Number(style.indent) || 0;
  const paraSpacing = Number(style.paraSpacing) || 0;
  const align = style.align || 'left';
  const { ascent, descent } = measurer.metrics(fontString(style), fontSize);
  const baselineOffset = (lh - (ascent + descent)) / 2 + ascent;
  const minW = Math.max(28, fontSize * 3.2);
  const results = frames.map(() => ({ lines: [], overflow: false }));
  if (!frames.length) return results;

  let fi = 0;
  let y = 0;
  /** Next free line band at or after the current position. */
  const nextSlot = (extraBefore, needW) => {
    let yy = y > 0 ? y + extraBefore : 0;
    let f = fi;
    while (f < frames.length) {
      const fr = frames[f];
      if (yy + lh > fr.innerH + 0.5) { f++; yy = 0; continue; }
      let segs = [[0, fr.innerW]];
      let blockedBottom = 0;
      for (const ex of fr.excl) {
        if (ex.y0 < yy + lh && ex.y1 > yy) { segs = subtract(segs, ex.x0, ex.x1); blockedBottom = Math.max(blockedBottom, ex.y1); }
      }
      let best = null;
      for (const s of segs) if (!best || s[1] - s[0] > best[1] - best[0]) best = s;
      const wBest = best ? best[1] - best[0] : 0;
      const full = wBest >= fr.innerW - 0.5;
      if (best && wBest >= minW && (full || wBest >= needW)) return { f, top: yy, x0: best[0], w: wBest, full };
      yy += lh;
      void blockedBottom;
    }
    return null;
  };

  const tokens = tokenize(measurer, paragraphs, style);
  const lastIdx = tokens.length - 1;
  outer:
  for (let pi = 0; pi < tokens.length; pi++) {
    const continued = pi === 0 && style.firstParaContinues;
    const paraIsLastAndContinues = pi === lastIdx && style.lastParaContinues;
    const maxW = frames[0].innerW;
    const words = [];
    for (const w of tokens[pi].words) {
      if (w.w > maxW - (words.length === 0 && !continued ? indent : 0)) words.push(...breakLongWord(measurer, w, maxW, ls));
      else words.push(w);
    }
    if (!words.length) {
      const slot = nextSlot(pi > 0 ? paraSpacing : 0, 0);
      if (!slot) { results[results.length - 1].overflow = true; break; }
      fi = slot.f;
      results[slot.f].lines.push({ top: slot.top, height: lh, baseline: slot.top + baselineOffset, pieces: [], isParaEnd: true });
      y = slot.top + lh;
      continue;
    }
    let i = 0;
    let firstLine = true;
    while (i < words.length) {
      const lineIndent = firstLine && !continued ? indent : 0;
      const slot = nextSlot(firstLine && pi > 0 ? paraSpacing : 0, words[i].w + lineIndent);
      if (!slot) { results[results.length - 1].overflow = true; break outer; }
      fi = slot.f;
      const avail = slot.w - lineIndent;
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
      let x = slot.x0 + lineIndent;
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
      results[slot.f].lines.push({ top: slot.top, height: lh, baseline: slot.top + baselineOffset, pieces, isParaEnd, firstOfPara: firstLine });
      y = slot.top + lh;
      i = j;
      firstLine = false;
    }
  }
  return results;
}

/** Caption / credit frames that belong to a picture (same article, directly under it). */
export function attachedCaptions(img, elements) {
  return elements.filter((e) => e.type === 'text' && (e.role === 'caption' || e.role === 'credit') && !e.chrome
    && ((img.groupId && e.groupId === img.groupId) || e.captionOf === img.id)
    && e.y >= img.y + img.height - 2 && e.y <= img.y + img.height + 14
    && e.x < img.x + img.width - 1 && e.x + e.width > img.x + 1);
}

/** Wrap rectangles: picture + its caption act as one block. */
export function wrapRects(elements) {
  return elements.filter(wrapsText).map((w) => {
    let { x, y, width, height } = w;
    for (const c of w.type === 'image' ? attachedCaptions(w, elements) : []) {
      const x1 = Math.max(x + width, c.x + c.width);
      const y1 = Math.max(y + height, c.y + c.height);
      x = Math.min(x, c.x); y = Math.min(y, c.y); width = x1 - x; height = y1 - y;
    }
    return { src: w, x, y, width, height, groupId: w.groupId, offset: Number(w.wrapOffset ?? DEFAULT_WRAP_OFFSET), rotation: w.rotation };
  });
}

/** Lay out every text frame of a page (with wrap + threads). */
export function layoutPageText(measurer, elements, vars) {
  const map = new Map();
  const wrappers = wrapRects(elements);
  const texts = elements.filter((e) => e.type === 'text' && e.visible !== false);
  const groups = new Map();
  for (const t of texts) {
    const key = t.threadId ? `t:${t.threadId}` : `s:${t.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  for (const frames of groups.values()) {
    frames.sort((a, b) => (a.threadIndex ?? 0) - (b.threadIndex ?? 0));
    const first = frames[0];
    const boxes = frames.map((el) => {
      const pad = Number(el.padding) || 0;
      const ix = el.x + pad;
      const iy = el.y + pad;
      const innerW = Math.max(4, el.width - pad * 2);
      const innerH = Math.max(0, el.height - pad * 2);
      const excl = [];
      if (!el.rotation && !el.ignoreWrap) {
        for (const w of wrappers) {
          if (w.rotation) continue;
          // headline, caption etc. of the same article are not pushed away by its own picture; only the body flows around it
          if (w.groupId && w.groupId === el.groupId && !el.threadId) continue;
          const off = w.offset;
          const x0 = w.x - off - ix;
          const x1 = w.x + w.width + off - ix;
          const y0 = w.y - off - iy;
          const y1 = w.y + w.height + off - iy;
          if (x1 <= 0 || x0 >= innerW || y1 <= 0 || y0 >= innerH) continue;
          excl.push({ x0, x1, y0, y1 });
        }
      }
      return { el, pad, innerW, innerH, excl };
    });
    const single = frames.length === 1;
    const noWrap = boxes.every((b) => !b.excl.length);
    // single frames without wrap (and any non-top aligned frame) use the classic layout
    if ((single && noWrap) || (single && first.verticalAlign && first.verticalAlign !== 'top') || first.rotation) {
      for (const el of frames) map.set(el.id, { ...layoutTextElement(measurer, el, vars), flowed: false });
      continue;
    }
    const paragraphs = applyTokens(textOf(first), vars);
    const style = first.threadId
      ? { ...first, firstParaContinues: first.threadFirstParaContinues ?? first.firstParaContinues, lastParaContinues: first.threadLastParaContinues ?? first.lastParaContinues }
      : first;
    const res = flowThread(measurer, boxes, paragraphs, style);
    boxes.forEach((b, k) => {
      const fontSize = Number(first.fontSize) || 12;
      map.set(b.el.id, {
        lines: res[k].lines, offsetX: b.pad, offsetY: b.pad, fontSize,
        lineHeight: fontSize * (Number(first.lineHeight) || 1.2),
        height: res[k].lines.length ? res[k].lines[res[k].lines.length - 1].top + res[k].lines[res[k].lines.length - 1].height : 0,
        overflow: res[k].overflow, flowed: true, innerW: b.innerW,
        // areas of the frame kept free for pictures/ads: clicks there go to the picture underneath
        holes: b.excl.map((e) => ({
          x0: Math.max(0, e.x0 + b.pad), y0: Math.max(0, e.y0 + b.pad),
          x1: Math.min(b.el.width, e.x1 + b.pad), y1: Math.min(b.el.height, e.y1 + b.pad),
        })),
        threadPos: frames.length > 1 ? `${k + 1}/${frames.length}` : null,
      });
    });
  }
  return map;
}

/** Is any thread of the page overflowing? Returns the ids of overflowing last frames. */
export function overflowingFrames(layouts) {
  const out = [];
  for (const [id, l] of layouts) if (l.overflow) out.push(id);
  return out;
}
