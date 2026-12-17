// Konva renderers for every element type. They mirror server/print/render.js exactly:
// same text layout (shared/textLayout.js), same baseline maths, same crop rect and
// same shape geometry, so the editor is a faithful preview of the printed page.
import { useEffect, useMemo, useState } from 'react';
import { Group, Rect, Shape, Image as KImage, Ellipse, Line, Text as KText } from 'react-konva';
import { layoutTextElement } from '@shared/textLayout.js';
import { layoutPageText } from '@shared/textFlow.js';
import { imageCropRect, adTextElements, hasGradient, konvaGradient, slantPoints } from '@shared/elements.js';
import { measurer } from '../lib/measure';
import { assetUrl } from '../api/client';

// ---------------------------------------------------------------- image cache -------
const imageCache = new Map();
export function useHtmlImage(src) {
  const url = src ? assetUrl(src) : null;
  const [img, setImg] = useState(() => (url && imageCache.get(url)?.complete ? imageCache.get(url).img : null));
  useEffect(() => {
    if (!url) return setImg(null);
    let entry = imageCache.get(url);
    if (!entry) {
      const im = new window.Image();
      im.crossOrigin = 'anonymous';
      entry = { img: im, complete: false, failed: false, waiters: new Set() };
      im.onload = () => { entry.complete = true; entry.waiters.forEach((f) => f()); };
      im.onerror = () => { entry.failed = true; entry.waiters.forEach((f) => f()); };
      im.src = url;
      imageCache.set(url, entry);
    }
    if (entry.complete) return setImg(entry.img);
    const done = () => setImg(entry.complete ? entry.img : null);
    entry.waiters.add(done);
    return () => entry.waiters.delete(done);
  }, [url]);
  return img;
}

// ---------------------------------------------------------------- text --------------
export function TextBody({ el, vars, showOverflow = false, x = 0, y = 0, layout: given }) {
  const own = useMemo(
    () => (given ? null : layoutTextElement(measurer, el, vars)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [given, el, vars?.page, vars?.pages, vars?.date, vars?.paper, vars?.edition, vars?.price, vars?.tagline, measurer.version],
  );
  const layout = given || own;
  const innerH = (Number(el.height) || 0) - (Number(el.padding) || 0);
  const sceneFunc = (kctx) => {
    const c = kctx._context;
    c.save();
    c.fillStyle = el.color || '#111';
    c.textBaseline = 'alphabetic';
    if ('letterSpacing' in c) c.letterSpacing = `${Number(el.letterSpacing) || 0}px`;
    layout.lines.forEach((line, li) => {
      if (li > 0 && layout.offsetY + line.top > innerH - 0.5) return;
      for (const p of line.pieces) {
        const m = measurer.metrics(p.font, layout.fontSize);
        const base = layout.offsetY + line.top + (line.height - (m.ascent + m.descent)) / 2 + m.ascent;
        c.font = p.font;
        c.fillText(p.text, layout.offsetX + p.x, base);
        if (p.u) c.fillRect(layout.offsetX + p.x, base + layout.fontSize * 0.12, p.w, Math.max(0.6, layout.fontSize * 0.06));
      }
    });
    c.restore();
  };
  const hitFunc = (kctx, shape) => {
    kctx.beginPath();
    kctx.rect(0, 0, el.width, el.height);
    // cut out the wrap areas (drawn anti-clockwise => holes), so a picture the text
    // flows around stays clickable even though the frame lies on top of it
    for (const h of layout?.holes || []) {
      if (h.x1 - h.x0 < 1 || h.y1 - h.y0 < 1) continue;
      kctx.moveTo(h.x0, h.y0);
      kctx.lineTo(h.x0, h.y1);
      kctx.lineTo(h.x1, h.y1);
      kctx.lineTo(h.x1, h.y0);
      kctx.closePath();
    }
    kctx.closePath();
    kctx.fillStrokeShape(shape);
  };
  return (
    <Group x={x} y={y}>
      <Shape width={el.width} height={el.height} sceneFunc={sceneFunc} hitFunc={hitFunc} fill="#000" perfectDrawEnabled={false} />
      {showOverflow && layout.overflow && (
        <Group x={el.width - 9} y={el.height - 9} listening={false}>
          <Rect width={9} height={9} fill="#dc2626" cornerRadius={1} />
          <KText text="+" fill="#fff" fontSize={10} width={9} align="center" y={-1} fontStyle="bold" />
        </Group>
      )}
    </Group>
  );
}

// ---------------------------------------------------------------- image -------------
function ImageBody({ el, src }) {
  const img = useHtmlImage(src);
  const pad = Number(el.padding) || 0;
  if (!img) {
    return (
      <Group x={pad} y={pad} listening={false}>
        <Rect width={el.width - pad * 2} height={el.height - pad * 2} fill="#e2e8f0" />
        <KText text="Image" width={el.width - pad * 2} height={el.height - pad * 2} align="center" verticalAlign="middle" fill="#64748b" fontSize={12} />
      </Group>
    );
  }
  const elx = { ...el, naturalWidth: el.naturalWidth || img.naturalWidth, naturalHeight: el.naturalHeight || img.naturalHeight };
  const r = imageCropRect(elx);
  // the web version may be smaller than the master: scale crop rect into its pixel space
  const kx = img.naturalWidth / elx.naturalWidth;
  const ky = img.naturalHeight / elx.naturalHeight;
  return (
    <Group x={pad} y={pad} clipX={0} clipY={0} clipWidth={el.width - pad * 2} clipHeight={el.height - pad * 2}>
      <KImage
        image={img} x={r.dx} y={r.dy} width={r.dw} height={r.dh}
        crop={{ x: r.sx * kx, y: r.sy * ky, width: r.sw * kx, height: r.sh * ky }}
        cornerRadius={Number(el.cornerRadius) || 0}
      />
    </Group>
  );
}

// ---------------------------------------------------------------- shapes ------------
function ShapeBody({ el }) {
  const w = el.width;
  const h = el.height;
  const sw = Number(el.strokeWidth) || 0;
  const grad = hasGradient(el.gradient);
  const common = { stroke: sw ? el.stroke : undefined, strokeWidth: sw, dash: el.dash ? [sw * 4, sw * 3] : undefined, fill: grad ? undefined : el.fill || undefined, ...(grad ? konvaGradient(el.gradient, w, h) : {}) };
  const hit = <Rect width={w} height={h} fill="rgba(0,0,0,0)" />;
  switch (el.shape) {
    case 'slant':
      return <Line points={slantPoints(w, h, el.flip)} closed fill={grad ? undefined : el.fill} {...(grad ? konvaGradient(el.gradient, w, h) : {})} stroke={sw ? el.stroke : undefined} strokeWidth={sw} />;
    case 'qr': {
      const mods = el.modules;
      const sceneFunc = (kctx) => {
        const c = kctx._context;
        c.fillStyle = '#ffffff';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#111111';
        if (!mods?.length) {
          // placeholder pattern until a QR code is generated
          const n = 21; const cell = w / (n + 2);
          for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (((r * 7 + q * 3) % 5 === 0) || ((r < 7 || r >= n - 7) && q < 7 && (r % 6 === 0 || q % 6 === 0 || (r % 6 > 1 && r % 6 < 5 && q > 1 && q < 5)))) c.fillRect((q + 1) * cell, (r + 1) * cell, cell, cell);
          return;
        }
        const n = mods.length;
        const cell = Math.min(w, h) / (n + 2);
        for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) if (mods[r][q] === '1') c.fillRect((q + 1) * cell, (r + 1) * cell, cell + 0.2, cell + 0.2);
      };
      return <Shape width={w} height={h} sceneFunc={sceneFunc} hitFunc={(kctx, shape) => { kctx.beginPath(); kctx.rect(0, 0, w, h); kctx.closePath(); kctx.fillStrokeShape(shape); }} fill="#000" />;
    }
    case 'ellipse': {
      // Konva ellipses are drawn around their centre: shift the gradient line accordingly
      const kg = grad ? konvaGradient(el.gradient, w, h) : null;
      const shift = (p) => ({ x: p.x - w / 2, y: p.y - h / 2 });
      return (
        <Ellipse x={w / 2} y={h / 2} radiusX={Math.max(0, w / 2 - sw / 2)} radiusY={Math.max(0, h / 2 - sw / 2)} {...common}
          {...(kg ? { ...kg, fillLinearGradientStartPoint: shift(kg.fillLinearGradientStartPoint), fillLinearGradientEndPoint: shift(kg.fillLinearGradientEndPoint) } : {})} />
      );
    }
    case 'hline':
    case 'thickRule':
      return <>{hit}<Line points={[0, h / 2, w, h / 2]} stroke={el.stroke} strokeWidth={sw} dash={common.dash} /></>;
    case 'vline':
      return <>{hit}<Line points={[w / 2, 0, w / 2, h]} stroke={el.stroke} strokeWidth={sw} dash={common.dash} /></>;
    case 'doubleRule':
      return <>{hit}<Line points={[0, h * 0.2, w, h * 0.2]} stroke={el.stroke} strokeWidth={sw} /><Line points={[0, h * 0.8, w, h * 0.8]} stroke={el.stroke} strokeWidth={sw} /></>;
    default: {
      const rr = el.shape === 'roundRect' ? Number(el.cornerRadius) || 10 : Number(el.cornerRadius) || 0;
      return <Rect x={sw / 2} y={sw / 2} width={Math.max(0, w - sw)} height={Math.max(0, h - sw)} cornerRadius={rr} {...common} fill={grad ? undefined : el.fill || 'rgba(0,0,0,0)'} {...(grad ? konvaGradient(el.gradient, Math.max(0, w - sw), Math.max(0, h - sw)) : {})} />;
    }
  }
}

function BoxDecor({ el, fill: withFill = true, border: withBorder = true }) {
  const bw = withBorder ? Number(el.border?.width) || 0 : 0;
  const grad = withFill && hasGradient(el.gradient);
  const fill = withFill ? el.background : null;
  if (!fill && !bw && !grad) return null;
  return (
    <>
      {grad ? <Rect width={el.width} height={el.height} {...konvaGradient(el.gradient, el.width, el.height)} listening={false} />
        : fill && <Rect width={el.width} height={el.height} fill={fill} listening={false} />}
      {bw > 0 && <Rect x={bw / 2} y={bw / 2} width={el.width - bw} height={el.height - bw} stroke={el.border.color || '#111'} strokeWidth={bw} listening={false} />}
    </>
  );
}

function AdBody({ el, vars }) {
  const texts = useMemo(() => adTextElements(el, measurer), [el]);
  return (
    <Group clipX={0} clipY={0} clipWidth={el.width} clipHeight={el.height}>
      {!el.src && hasGradient(el.design?.gradient)
        ? <Rect width={el.width} height={el.height} {...konvaGradient(el.design.gradient, el.width, el.height)} />
        : <Rect width={el.width} height={el.height} fill={el.src ? '#ffffff' : el.design?.background || '#fff'} />}
      {el.src && <ImageBody el={{ ...el, padding: 0, crop: el.crop || { scale: 1, offsetX: 0.5, offsetY: 0.5 }, fit: el.fit || 'cover' }} src={el.src} />}
      {texts.map((t) => <TextBody key={t.id} el={t} vars={vars} x={t.x} y={t.y} />)}
    </Group>
  );
}

/** Element content (without position). */
export function ElementBody({ el, vars, showOverflow, layout }) {
  if (el.type === 'text') return <><BoxDecor el={el} /><TextBody el={el} vars={vars} showOverflow={showOverflow} layout={layout} /></>;
  if (el.type === 'image') return <><BoxDecor el={el} border={false} /><ImageBody el={el} src={el.src} /><BoxDecor el={el} fill={false} /></>;
  if (el.type === 'shape') return <ShapeBody el={el} />;
  if (el.type === 'ad') return <><AdBody el={el} vars={vars} /><BoxDecor el={el} fill={false} /></>;
  return null;
}

/** Page background: solid colour or gradient. */
export function PageFill({ page, x, y, w, h, ...rest }) {
  const g = page.background?.gradient;
  if (hasGradient(g)) return <Rect x={x} y={y} width={w} height={h} {...konvaGradient(g, w, h)} {...rest} />;
  return <Rect x={x} y={y} width={w} height={h} fill={page.background?.color || '#fff'} {...rest} />;
}

/** Static page renderer for thumbnails / preview. */
export function StaticPage({ page, geometry, vars }) {
  // vars may carry live article page numbers (artpage) for headline teasers
  const bgImg = useHtmlImage(page.background?.image);
  const layouts = useMemo(() => layoutPageText(measurer, page.elements, vars), [page.elements, vars]);
  return (
    <Group listening={false}>
      <PageFill page={page} x={0} y={0} w={geometry.pageW} h={geometry.pageH} />
      {bgImg && <KImage image={bgImg} width={geometry.pageW} height={geometry.pageH} opacity={page.background?.opacity ?? 1} />}
      {page.elements.map((el) => (el.visible === false ? null : (
        <Group key={el.id} x={el.x} y={el.y} rotation={el.rotation || 0} opacity={el.opacity ?? 1}>
          <ElementBody el={el} vars={vars} layout={layouts.get(el.id)} />
        </Group>
      )))}
    </Group>
  );
}
