import { memo, useMemo, useState } from 'react';
import { Stage, Layer } from 'react-konva';
import { Plus, Copy, Trash2, Star, ChevronUp, ChevronDown } from 'lucide-react';
import { useEditor } from '../stores/editor';
import { confirmDialog } from '../stores/ui';
import { computeGeometry } from '@shared/pageSizes.js';
import { pageVars, articlePageMap } from '@shared/elements.js';
import { StaticPage } from './nodes';

const THUMB_W = 92;

const Thumb = memo(function Thumb({ page, g, vars }) {
  const scale = THUMB_W / g.pageW;
  return (
    <Stage width={THUMB_W} height={g.pageH * scale} scaleX={scale} scaleY={scale} listening={false}>
      <Layer listening={false}><StaticPage page={page} geometry={g} vars={vars} /></Layer>
    </Stage>
  );
}, (a, b) => a.page === b.page && a.g === b.g && a.vars.page === b.vars.page && a.vars.pages === b.vars.pages && a.vars.date === b.vars.date && a.vars.artpage === b.vars.artpage);

export default function PageStrip() {
  const { pages, current, setCurrent, settings, addPage, duplicatePage, deletePage, renamePage, movePage, setFrontPage, projectName } = useEditor();
  const g = useMemo(() => computeGeometry(settings), [settings]);
  const [renaming, setRenaming] = useState(null);
  const [dragFrom, setDragFrom] = useState(null);
  const [dropAt, setDropAt] = useState(null);
  const artKey = JSON.stringify(articlePageMap(pages));
  const varsFor = useMemo(() => { const ap = JSON.parse(artKey); return pages.map((_, i) => pageVars({ name: projectName, settings }, i, pages.length, ap)); }, [pages.length, settings, projectName, artKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const del = async (i) => {
    if (!(await confirmDialog({ title: 'Delete page?', message: `“${pages[i].name}” and its ${pages[i].elements.length} elements will be removed (undo with Ctrl+Z).`, confirmText: 'Delete', danger: true }))) return;
    deletePage(i);
  };

  return (
    <div className="flex w-[140px] shrink-0 flex-col border-r border-indigo-100 bg-gradient-to-b from-slate-50 to-indigo-50">
      <div className="flex items-center justify-between border-b border-indigo-100 bg-white px-2.5 py-2.5">
        <span className="text-[12.5px] font-bold uppercase tracking-wide text-indigo-900/60">Pages ({pages.length})</span>
        <button title="Add page after current" className="rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 p-1 text-white shadow hover:brightness-110" onClick={() => addPage(current)}><Plus size={16} /></button>
      </div>
      <div className="scroll-thin flex-1 space-y-3 overflow-y-auto px-2 py-3">
        {pages.map((p, i) => (
          <div
            key={p.id ? `p${p.id}` : `n${i}`}
            draggable onDragStart={(e) => { setDragFrom(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }}
            onDragOver={(e) => { if (dragFrom !== null) { e.preventDefault(); setDropAt(i); } }}
            onDragLeave={() => setDropAt(null)}
            onDrop={(e) => { e.preventDefault(); if (dragFrom !== null) movePage(dragFrom, i); setDragFrom(null); setDropAt(null); }}
            onDragEnd={() => { setDragFrom(null); setDropAt(null); }}
            className={`group relative ${dropAt === i && dragFrom !== i ? 'border-t-4 border-blue-500 pt-1' : ''}`}
          >
            <button onClick={() => setCurrent(i)} className={`block overflow-hidden rounded-sm bg-white shadow ${i === current ? 'ring-[3px] ring-indigo-500 ring-offset-2 shadow-lg shadow-indigo-500/30' : 'ring-1 ring-slate-300 hover:ring-indigo-300'}`} style={{ width: THUMB_W, marginLeft: 6 }}>
              <Thumb page={p} g={g} vars={varsFor[i]} />
            </button>
            <div className="mt-1 flex items-center gap-1 px-1">
              <span className="text-[11.5px] font-bold text-slate-500">{i + 1}</span>
              {p.is_front && <Star size={10} className="fill-amber-400 text-amber-500" />}
              {renaming === i ? (
                <input autoFocus className="input-sm !py-0 text-[11.5px]" defaultValue={p.name}
                  onBlur={(e) => { renamePage(i, e.target.value || p.name); setRenaming(null); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setRenaming(null); e.stopPropagation(); }} />
              ) : (
                <span className="flex-1 cursor-text truncate text-[11.5px] text-slate-600" title="Double-click to rename" onDoubleClick={() => setRenaming(i)}>{p.name}</span>
              )}
            </div>
            <div className="absolute right-0 top-0 hidden flex-col gap-0.5 rounded bg-white/95 p-0.5 shadow group-hover:flex">
              <button title="Move up" className="rounded p-0.5 hover:bg-slate-100" onClick={() => movePage(i, i - 1)}><ChevronUp size={12} /></button>
              <button title="Move down" className="rounded p-0.5 hover:bg-slate-100" onClick={() => movePage(i, i + 1)}><ChevronDown size={12} /></button>
              <button title="Duplicate" className="rounded p-0.5 hover:bg-slate-100" onClick={() => duplicatePage(i)}><Copy size={12} /></button>
              <button title="Set as front page" className="rounded p-0.5 hover:bg-slate-100" onClick={() => setFrontPage(i)}><Star size={12} /></button>
              <button title="Delete" className="rounded p-0.5 text-red-600 hover:bg-red-50" onClick={() => del(i)}><Trash2 size={12} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
