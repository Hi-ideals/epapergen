// Minimal, dependency-free rich text model used everywhere.
// Paragraph model: [{ runs: [{ text, b?, i?, u? }] }]
// Works in Node and in the browser (no DOMParser needed).

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

export const escapeHtml = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const BLOCK = new Set(['p', 'div', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote']);

/** Parse limited HTML (p/div/br/b/strong/i/em/u/span) into paragraphs. Unknown tags are dropped. */
export function htmlToParagraphs(html) {
  const src = String(html ?? '');
  if (!/[<&]/.test(src)) return textToParagraphs(src);
  const paras = [];
  let current = { runs: [] };
  const stack = { b: 0, i: 0, u: 0 };
  const pushPara = () => {
    paras.push(current);
    current = { runs: [] };
  };
  const re = /<\/?([a-z0-9]+)[^>]*>|([^<]+)/gi;
  let m;
  let seenBlockContent = false;
  while ((m = re.exec(src))) {
    if (m[2] !== undefined) {
      const text = decodeEntities(m[2]).replace(/[\r\n\t]+/g, ' ');
      if (!text) continue;
      current.runs.push({ text, ...(stack.b ? { b: true } : {}), ...(stack.i ? { i: true } : {}), ...(stack.u ? { u: true } : {}) });
      seenBlockContent = true;
      continue;
    }
    const tag = m[1].toLowerCase();
    const closing = m[0][1] === '/';
    if (tag === 'br') { pushPara(); continue; }
    if (BLOCK.has(tag)) {
      if (current.runs.length || seenBlockContent) pushPara();
      seenBlockContent = false;
      if (tag.startsWith('h') && !closing) stack.b++;
      if (tag.startsWith('h') && closing) stack.b = Math.max(0, stack.b - 1);
      continue;
    }
    const key = tag === 'strong' || tag === 'b' ? 'b' : tag === 'em' || tag === 'i' ? 'i' : tag === 'u' ? 'u' : null;
    if (key) stack[key] = Math.max(0, stack[key] + (closing ? -1 : 1));
  }
  if (current.runs.length) pushPara();
  return normalizeParagraphs(paras);
}

export function normalizeParagraphs(paras) {
  const out = [];
  for (const p of paras || []) {
    const runs = [];
    for (const r of p.runs || []) {
      if (!r.text) continue;
      const prev = runs[runs.length - 1];
      if (prev && !!prev.b === !!r.b && !!prev.i === !!r.i && !!prev.u === !!r.u) prev.text += r.text;
      else runs.push({ text: r.text, ...(r.b ? { b: true } : {}), ...(r.i ? { i: true } : {}), ...(r.u ? { u: true } : {}) });
    }
    // trim leading/trailing whitespace of the paragraph
    if (runs.length) {
      runs[0].text = runs[0].text.replace(/^\s+/, '');
      runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/\s+$/, '');
    }
    const filtered = runs.filter((r) => r.text.length);
    if (filtered.length) out.push({ runs: filtered });
  }
  return out;
}

export function textToParagraphs(text) {
  return normalizeParagraphs(
    String(text ?? '')
      .split(/\r?\n/)
      .map((line) => ({ runs: [{ text: line }] })),
  );
}

export function paragraphsToText(paras) {
  return (paras || []).map((p) => p.runs.map((r) => r.text).join('')).join('\n');
}

export function paragraphsToHtml(paras) {
  return (paras || [])
    .map((p) => {
      const inner = p.runs
        .map((r) => {
          let t = escapeHtml(r.text);
          if (r.u) t = `<u>${t}</u>`;
          if (r.i) t = `<i>${t}</i>`;
          if (r.b) t = `<b>${t}</b>`;
          return t;
        })
        .join('');
      return `<p>${inner || '<br>'}</p>`;
    })
    .join('');
}

/** Sanitize editor HTML down to the supported tag set. */
export const sanitizeHtml = (html) => paragraphsToHtml(htmlToParagraphs(html));

export const paragraphsWordCount = (paras) =>
  paragraphsToText(paras).split(/\s+/).filter(Boolean).length;
