import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Group, Rect, Line, Text, Transformer, Image as KImage } from 'react-konva';
import { useEditor } from '../stores/editor';
import { computeGeometry, mmToPx } from '@shared/pageSizes.js';
import { pageVars, articlePageMap } from '@shared/elements.js';
import { ElementBody, useHtmlImage, PageFill } from './nodes';
import { layoutPageText, wrapsText, attachedCaptions } from '@shared/textFlow.js';
import { measurer } from '../lib/measure';
import TextEditOverlay from './TextEditOverlay';
import { handleDrop } from './dropActions';

export const PAD = 48; // px around the page (in page units) to show bleed & guides

export default function Workspace({ containerRef: externalRef }) {
  const {
    pages, current, settings, zoom, selected, select, updateElements, guides, setGuides, editingTextId, setEditingText, projectName,
  } = useEditor();
  const page = pages[current];
  const g = useMemo(() => computeGeometry(settings), [settings]);
  // free-form header design: only the header items can be touched, the rest of the page is dimmed
  const headerEdit = useEditor((st) => st.headerEdit);
  const headerEditOn = !!headerEdit && headerEdit.pageIndex === current;
  const contentSet = useMemo(() => new Set(headerEdit?.contentIds || []), [headerEdit]);
  const headerLocked = (el) => headerEditOn && (el.chrome || contentSet.has(el.id));
  const headerBottom = useMemo(() => {
    if (!headerEditOn) return 0;
    const parts = page.elements.filter((e) => !e.chrome && !contentSet.has(e.id) && e.visible !== false);
    return parts.length ? Math.max(...parts.map((e) => e.y + e.height)) + 4 : g.contentY + 60;
  }, [headerEditOn, page, contentSet, g]);
  const artPages = useMemo(() => articlePageMap(pages), [pages]);
  const vars = useMemo(() => pageVars({ name: projectName, settings }, current, pages.length, artPages), [settings, current, pages.length, projectName, artPages]);
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const trRef = useRef(null);
  const dragStart = useRef(null);
  const [marquee, setMarquee] = useState(null);
  // live positions of elements being dragged, so text re-wraps while a picture moves
  const [liveMoves, setLiveMoves] = useState(null);
  const liveRaf = useRef(0);
  const [spaceDown, setSpaceDown] = useState(false);
  const panRef = useRef(null);
  const bgImg = useHtmlImage(page?.background?.image);

  useEffect(() => { if (externalRef) externalRef.current = wrapRef.current; }, [externalRef]);

  const layoutElements = useMemo(() => {
    if (!page) return [];
    if (!liveMoves) return page.elements;
    return page.elements.map((e) => (liveMoves[e.id] ? { ...e, ...liveMoves[e.id] } : e));
  }, [page, liveMoves]);
  const textLayouts = useMemo(() => layoutPageText(measurer, layoutElements, vars), [layoutElements, vars]);

  const stageW = (g.pageW + PAD * 2) * zoom;
  const stageH = (g.pageH + PAD * 2) * zoom;

  // ------------------------------------------------------------ transformer binding
  useEffect(() => {
    const tr = trRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;
    const nodes = selected
      .map((id) => page?.elements.find((e) => e.id === id))
      .filter((e) => e && !e.locked && e.visible !== false && e.id !== editingTextId)
      .map((e) => stage.findOne(`#${CSS.escape(e.id)}`))
      .filter(Boolean);
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selected, page, editingTextId]);

  // ------------------------------------------------------------ keyboard: space to pan
  useEffect(() => {
    const down = (e) => {
      if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !e.target.isContentEditable) {
        setSpaceDown(true);
        e.preventDefault();
      }
    };
    const up = (e) => { if (e.code === 'Space') setSpaceDown(false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, []);

  // ------------------------------------------------------------ ctrl+wheel zoom
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const st = useEditor.getState();
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left + el.scrollLeft;
      const my = e.clientY - rect.top + el.scrollTop;
      const newZoom = Math.max(0.1, Math.min(4, st.zoom * factor));
      const k = newZoom / st.zoom;
      st.setZoom(newZoom);
      requestAnimationFrame(() => {
        el.scrollLeft = mx * k - (e.clientX - rect.left);
        el.scrollTop = my * k - (e.clientY - rect.top);
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const toPage = useCallback(() => {
    const p = stageRef.current.getPointerPosition();
    return { x: p.x / zoom - PAD, y: p.y / zoom - PAD };
  }, [zoom]);

  // ------------------------------------------------------------ snapping
  const snapTargets = useMemo(() => {
    const v = [g.contentX, g.contentX + g.contentW, g.pageW / 2, 0, g.pageW];
    g.columnXs.forEach((x) => v.push(x, x + g.colW));
    const h = [g.contentY, g.contentY + g.contentH, g.pageH / 2, 0, g.pageH];
    return { v, h };
  }, [g]);

  const computeSnap = (el, x, y, movingIds) => {
    const th = 6 / zoom;
    const v = [...snapTargets.v];
    const h = [...snapTargets.h];
    for (const o of page.elements) {
      if (movingIds.has(o.id) || o.visible === false) continue;
      v.push(o.x, o.x + o.width / 2, o.x + o.width);
      h.push(o.y, o.y + o.height / 2, o.y + o.height);
    }
    const best = (cands, edges) => {
      let r = null;
      for (const t of cands) for (const [off, val] of edges) {
        const d = Math.abs(t - val);
        if (d < th && (!r || d < r.d)) r = { d, t, off };
      }
      return r;
    };
    const bx = best(v, [[0, x], [el.width / 2, x + el.width / 2], [el.width, x + el.width]]);
    const by = best(h, [[0, y], [el.height / 2, y + el.height / 2], [el.height, y + el.height]]);
    const lines = [];
    let nx = x;
    let ny = y;
    if (bx) { nx = bx.t - bx.off; lines.push({ type: 'v', pos: bx.t }); }
    else if (settings.snapToGrid) { const gs = mmToPx(settings.gridSize || 5); nx = Math.round(x / gs) * gs; }
    if (by) { ny = by.t - by.off; lines.push({ type: 'h', pos: by.t }); }
    else if (settings.snapToGrid) { const gs = mmToPx(settings.gridSize || 5); ny = Math.round(y / gs) * gs; }
    return { x: nx, y: ny, lines };
  };

  // ------------------------------------------------------------ element events
  const onElementMouseDown = (e, el) => {
    if (spaceDown) return;
    e.cancelBubble = true;
    const additive = e.evt.shiftKey || e.evt.ctrlKey || e.evt.metaKey;
    if (additive) select([el.id], true);
    else if (!selected.includes(el.id)) select([el.id]);
  };

  const onDragStart = (e, el) => {
    // with several elements selected the transformer fires dragstart/dragmove/dragend on EVERY
    // selected node; only the node under the mouse (the first one) leads the drag
    if (dragStart.current) return;
    let ids = selected.includes(el.id) ? selected : [el.id];
    // a picture takes its caption along
    const caps = ids.flatMap((id) => { const o = page.elements.find((x) => x.id === id); return o?.type === 'image' ? attachedCaptions(o, page.elements).map((c) => c.id) : []; });
    if (caps.length) ids = [...new Set([...ids, ...caps])];
    const stage = stageRef.current;
    dragStart.current = {
      lead: el.id,
      anchor: { x: el.x, y: el.y },
      ids: new Set(ids),
      wraps: ids.some((id) => { const o = page.elements.find((x) => x.id === id); return o && wrapsText(o); }),
      others: ids.filter((id) => id !== el.id).map((id) => {
        const o = page.elements.find((x) => x.id === id);
        return o && !o.locked ? { id, node: stage.findOne(`#${CSS.escape(id)}`), x: o.x, y: o.y } : null;
      }).filter(Boolean),
    };
  };
  const onDragMove = (e, el) => {
    const node = e.target;
    const ds = dragStart.current;
    if (!ds || ds.lead !== el.id) return;
    const snapped = e.evt.altKey ? { x: node.x(), y: node.y(), lines: [] } : computeSnap(el, node.x(), node.y(), ds.ids);
    node.position({ x: snapped.x, y: snapped.y });
    const dx = snapped.x - ds.anchor.x;
    const dy = snapped.y - ds.anchor.y;
    for (const o of ds.others) o.node?.position({ x: o.x + dx, y: o.y + dy });
    setGuides(snapped.lines);
    // re-wrap text live while a picture / ad / wrapping shape is dragged
    if (ds.wraps) {
      cancelAnimationFrame(liveRaf.current);
      liveRaf.current = requestAnimationFrame(() => {
        const moves = { [el.id]: { x: snapped.x, y: snapped.y } };
        for (const o of ds.others) moves[o.id] = { x: o.x + dx, y: o.y + dy };
        setLiveMoves(moves);
      });
    }
  };
  const onDragEnd = (e, el) => {
    const ds = dragStart.current;
    if (ds && ds.lead !== el.id) return;
    dragStart.current = null;
    setGuides([]);
    cancelAnimationFrame(liveRaf.current);
    setLiveMoves(null);
    if (!ds) return;
    const dx = e.target.x() - ds.anchor.x;
    const dy = e.target.y() - ds.anchor.y;
    if (!dx && !dy) return;
    const ids = [el.id, ...ds.others.map((o) => o.id)];
    // a whole article dropped onto another article: the two swap places
    if (ids.length > 1 && !e.evt?.altKey) {
      // put the dragged nodes back first: the canvas only re-positions a node when its stored x/y changes
      const back = () => { e.target.position(ds.anchor); for (const o of ds.others) o.node?.position({ x: o.x, y: o.y }); };
      back();
      if (useEditor.getState().dropArticle(ids, dx, dy)) return;
    }
    updateElements(ids, (x) => ({ x: x.x + dx, y: x.y + dy }));
    if (ds.wraps) useEditor.getState().autoFitStories();
  };

  const onTransformEnd = () => {
    const nodes = trRef.current.nodes();
    const patches = new Map();
    for (const n of nodes) {
      const sx = n.scaleX();
      const sy = n.scaleY();
      const el = page.elements.find((x) => x.id === n.id());
      if (!el) continue;
      patches.set(el.id, {
        x: n.x(), y: n.y(), rotation: Math.round(n.rotation() * 100) / 100,
        width: Math.max(4, el.width * sx), height: Math.max(2, el.height * sy),
      });
      n.scale({ x: 1, y: 1 });
    }
    updateElements([...patches.keys()], (e) => patches.get(e.id));
    if ([...patches.keys()].some((id) => { const o = page.elements.find((x) => x.id === id); return o && (wrapsText(o) || o.threadId); })) useEditor.getState().autoFitStories();
  };

  // ------------------------------------------------------------ stage: marquee & pan
  const onStageMouseDown = (e) => {
    if (spaceDown || e.evt.button === 1) {
      const w = wrapRef.current;
      panRef.current = { x: e.evt.clientX, y: e.evt.clientY, sl: w.scrollLeft, st: w.scrollTop };
      return;
    }
    const t = e.target;
    if (t === stageRef.current || t.name() === 'page-bg') {
      if (editingTextId) setEditingText(null);
      const p = toPage();
      setMarquee({ x0: p.x, y0: p.y, x1: p.x, y1: p.y, additive: e.evt.shiftKey });
      if (!e.evt.shiftKey) select([]);
    }
  };
  const onStageMouseMove = (e) => {
    if (panRef.current) {
      const w = wrapRef.current;
      w.scrollLeft = panRef.current.sl - (e.evt.clientX - panRef.current.x);
      w.scrollTop = panRef.current.st - (e.evt.clientY - panRef.current.y);
      return;
    }
    if (!marquee) return;
    const p = toPage();
    setMarquee((m) => ({ ...m, x1: p.x, y1: p.y }));
  };
  const onStageMouseUp = () => {
    panRef.current = null;
    if (!marquee) return;
    const x0 = Math.min(marquee.x0, marquee.x1);
    const x1 = Math.max(marquee.x0, marquee.x1);
    const y0 = Math.min(marquee.y0, marquee.y1);
    const y1 = Math.max(marquee.y0, marquee.y1);
    if (x1 - x0 > 3 || y1 - y0 > 3) {
      const ids = page.elements
        .filter((el) => !el.locked && !headerLocked(el) && el.visible !== false && el.x < x1 && el.x + el.width > x0 && el.y < y1 && el.y + el.height > y0)
        .map((el) => el.id);
      select(ids, marquee.additive);
    }
    setMarquee(null);
  };

  // ------------------------------------------------------------ drop from sidebar
  const onDrop = (e) => {
    const raw = e.dataTransfer.getData('application/x-epaper');
    if (!raw) return;
    e.preventDefault();
    stageRef.current.setPointersPositions(e);
    handleDrop(JSON.parse(raw), toPage());
  };

  if (!page) return null;
  const s = settings;
  const gridPx = mmToPx(s.gridSize || 5);

  return (
    <div
      ref={wrapRef}
      className={`scroll-thin relative h-full w-full overflow-auto bg-gradient-to-br from-slate-200 via-indigo-100/70 to-violet-100 ${spaceDown ? 'cursor-grab' : ''}`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('application/x-epaper')) e.preventDefault(); }}
      onDrop={onDrop}
    >
      <div style={{ width: Math.max(stageW, 10), height: Math.max(stageH, 10), margin: '0 auto', position: 'relative' }}>
        <Stage
          ref={stageRef} width={stageW} height={stageH} scaleX={zoom} scaleY={zoom}
          onMouseDown={onStageMouseDown} onMouseMove={onStageMouseMove} onMouseUp={onStageMouseUp}
        >
          {/* -------- page, background, guides -------- */}
          <Layer listening>
            <Group x={PAD} y={PAD}>
              {s.showBleed && (
                <Rect x={-g.bleed} y={-g.bleed} width={g.pageW + g.bleed * 2} height={g.pageH + g.bleed * 2}
                  fill={page.background?.color || '#fff'} stroke="#ef4444" strokeWidth={1 / zoom} dash={[6 / zoom, 4 / zoom]} opacity={0.55} listening={false} />
              )}
              <PageFill page={page} name="page-bg" x={0} y={0} w={g.pageW} h={g.pageH} shadowColor="#000" shadowBlur={18} shadowOpacity={0.22} />
              {bgImg && <KImage image={bgImg} width={g.pageW} height={g.pageH} opacity={page.background?.opacity ?? 1} listening={false} />}
              {s.showGrid && (
                <Group listening={false} opacity={0.5}>
                  {Array.from({ length: Math.floor(g.pageW / gridPx) }, (_, i) => (
                    <Line key={`gv${i}`} points={[(i + 1) * gridPx, 0, (i + 1) * gridPx, g.pageH]} stroke="#cbd5e1" strokeWidth={0.5 / zoom} />
                  ))}
                  {Array.from({ length: Math.floor(g.pageH / gridPx) }, (_, i) => (
                    <Line key={`gh${i}`} points={[0, (i + 1) * gridPx, g.pageW, (i + 1) * gridPx]} stroke="#cbd5e1" strokeWidth={0.5 / zoom} />
                  ))}
                </Group>
              )}
              {s.showGuides && (
                <Group listening={false}>
                  {g.columnXs.map((x, i) => (
                    <Rect key={`c${i}`} x={x} y={g.contentY} width={g.colW} height={g.contentH} fill="rgba(59,130,246,0.035)" stroke="#93c5fd" strokeWidth={0.75 / zoom} />
                  ))}
                  <Rect x={g.contentX} y={g.contentY} width={g.contentW} height={g.contentH} stroke="#ec4899" strokeWidth={1 / zoom} />
                  <Rect x={g.safe} y={g.safe} width={g.pageW - g.safe * 2} height={g.pageH - g.safe * 2} stroke="#22c55e" strokeWidth={0.75 / zoom} dash={[3 / zoom, 3 / zoom]} />
                </Group>
              )}
            </Group>
          </Layer>

          {/* -------- elements -------- */}
          <Layer>
            <Group x={PAD} y={PAD}>
              {page.elements.map((el) => (el.visible === false ? null : (
                <Group
                  key={el.id} id={el.id} x={el.x} y={el.y} rotation={el.rotation || 0}
                  opacity={(el.opacity ?? 1) * (headerLocked(el) ? 0.22 : 1)}
                  listening={!headerLocked(el)}
                  draggable={!el.locked && !spaceDown && el.id !== editingTextId}
                  onMouseDown={(e) => onElementMouseDown(e, el)}
                  onTap={(e) => onElementMouseDown(e, el)}
                  onDblClick={() => { if (el.type === 'text' && !el.locked) setEditingText(el.id); }}
                  onDragStart={(e) => onDragStart(e, el)}
                  onDragMove={(e) => onDragMove(e, el)}
                  onDragEnd={(e) => onDragEnd(e, el)}
                  onTransformEnd={onTransformEnd}
                >
                  <ElementBody el={el} vars={vars} showOverflow layout={textLayouts.get(el.id)} />
                  {el.id === editingTextId && <Rect width={el.width} height={el.height} fill="rgba(255,255,255,0.85)" listening={false} />}
                </Group>
              )))}
            </Group>
          </Layer>

          {/* -------- selection UI -------- */}
          <Layer>
            <Group x={PAD} y={PAD} listening={false}>
              {page.elements.filter((el) => selected.includes(el.id) && el.locked).map((el) => (
                <Rect key={`lk${el.id}`} x={el.x} y={el.y} width={el.width} height={el.height} rotation={el.rotation || 0} stroke="#f59e0b" strokeWidth={1.5 / zoom} dash={[4 / zoom, 3 / zoom]} />
              ))}
              {headerEditOn && (
                <>
                  <Rect x={0} y={0} width={g.pageW} height={headerBottom} fill="rgba(217,70,239,0.04)" />
                  <Line points={[-PAD, headerBottom, g.pageW + PAD, headerBottom]} stroke="#d946ef" strokeWidth={1.5 / zoom} dash={[8 / zoom, 5 / zoom]} />
                  <Text x={g.contentX} y={headerBottom + 3 / zoom} text="▲ HEADER  (ends at the lowest item you place)" fontSize={11 / zoom} fontStyle="bold" fill="#c026d3" />
                </>
              )}
              {guides.map((gd, i) => (gd.type === 'v'
                ? <Line key={i} points={[gd.pos, -PAD, gd.pos, g.pageH + PAD]} stroke="#f43f5e" strokeWidth={1 / zoom} />
                : <Line key={i} points={[-PAD, gd.pos, g.pageW + PAD, gd.pos]} stroke="#f43f5e" strokeWidth={1 / zoom} />))}
              {marquee && (
                <Rect x={Math.min(marquee.x0, marquee.x1)} y={Math.min(marquee.y0, marquee.y1)} width={Math.abs(marquee.x1 - marquee.x0)} height={Math.abs(marquee.y1 - marquee.y0)}
                  fill="rgba(37,99,235,0.08)" stroke="#2563eb" strokeWidth={1 / zoom} />
              )}
            </Group>
            <Transformer
              ref={trRef} rotateEnabled keepRatio={false} ignoreStroke
              rotationSnaps={[0, 90, 180, 270]} rotationSnapTolerance={4}
              anchorSize={8} borderStroke="#2563eb" anchorStroke="#2563eb" anchorCornerRadius={2}
              boundBoxFunc={(oldB, newB) => (Math.abs(newB.width) < 6 || Math.abs(newB.height) < 3 ? oldB : newB)}
            />
          </Layer>
        </Stage>
        {editingTextId && <TextEditOverlay key={editingTextId} zoom={zoom} pad={PAD} />}
      </div>
    </div>
  );
}
