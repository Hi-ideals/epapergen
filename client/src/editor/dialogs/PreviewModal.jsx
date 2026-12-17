import { useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer } from 'react-konva';
import { X } from 'lucide-react';
import { useEditor } from '../../stores/editor';
import { computeGeometry } from '@shared/pageSizes.js';
import { pageVars, articlePageMap } from '@shared/elements.js';
import { StaticPage } from '../nodes';

export default function PreviewModal({ onClose }) {
  const { pages, settings, projectName, setCurrent } = useEditor();
  const g = useMemo(() => computeGeometry(settings), [settings]);
  const [spread, setSpread] = useState(false);
  const artPages = useMemo(() => articlePageMap(pages), [pages]);
  const ref = useRef(null);
  const [w, setW] = useState(900);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    if (ref.current) ro.observe(ref.current);
    return () => { window.removeEventListener('keydown', onKey); ro.disconnect(); };
  }, [onClose]);
  const perRow = spread ? 2 : 1;
  const scale = Math.min((w - 80 - (perRow - 1) * 24) / perRow / g.pageW, spread ? 1 : 1.2);
  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-slate-800">
      <div className="flex items-center gap-3 bg-navy-900 px-4 py-2 text-white">
        <div className="font-semibold">Preview · {projectName}</div>
        <div className="text-xs text-slate-400">{pages.length} pages · {g.widthMm} × {g.heightMm} mm</div>
        <label className="ml-4 flex items-center gap-1.5 text-xs"><input type="checkbox" checked={spread} onChange={(e) => setSpread(e.target.checked)} />Two-page view</label>
        <button className="tb-btn ml-auto" onClick={onClose}><X size={16} />Close</button>
      </div>
      <div ref={ref} className="scroll-thin flex-1 overflow-y-auto p-10">
        <div className="mx-auto flex flex-wrap justify-center gap-6">
          {pages.map((p, i) => (
            <div key={i} className="text-center">
              <button className="shadow-2xl" title="Open this page in the editor" onClick={() => { setCurrent(i); onClose(); }}>
                <Stage width={g.pageW * scale} height={g.pageH * scale} scaleX={scale} scaleY={scale} listening={false}>
                  <Layer listening={false}><StaticPage page={p} geometry={g} vars={pageVars({ settings }, i, pages.length, artPages)} /></Layer>
                </Stage>
              </button>
              <div className="mt-2 text-xs text-slate-300">{i + 1}. {p.name}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
