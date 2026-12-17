// Floating bar shown while the front-page header is being designed free-form on the page.
import { Check, X, Type, Image as ImageIcon, Shapes, Minus } from 'lucide-react';
import { useEditor } from '../stores/editor';
import { toast } from '../stores/ui';
import { computeGeometry, PX_PER_MM } from '@shared/pageSizes.js';
import { createText, createShape } from '@shared/elements.js';

export default function HeaderEditBar({ onDone }) {
  const { headerEdit, finishHeaderEdit, cancelHeaderEdit, addElements, settings, current, setCurrent, pages, headerEditParts, headerEditBottom } = useEditor();
  if (!headerEdit) return null;
  void pages; // re-render when the page changes
  const parts = headerEditParts();
  const bottom = headerEditBottom();
  const g = computeGeometry(settings);
  const onPage = current === headerEdit.pageIndex;
  const heightMm = Math.max(0, (bottom - g.contentY) / (PX_PER_MM || 96 / 25.4));
  const y = g.contentY + 10;
  const quick = (kind) => {
    if (!onPage) setCurrent(headerEdit.pageIndex);
    const X = g.contentX + g.contentW / 2;
    if (kind === 'text') addElements([createText('custom', 'Your text', { x: X - 120, y, width: 240, height: 40, fontSize: 28, fontFamily: 'serif', fontWeight: '700', align: 'center' })]);
    else if (kind === 'date') addElements([createText('custom', '{weekday}, {date}  •  {edition}  •  {price}', { x: g.contentX, y, width: g.contentW, height: 14, fontSize: 9, fontFamily: 'sans', fontWeight: '700', align: 'center' })]);
    else if (kind === 'line') addElements([createShape('hline', { x: g.contentX, y: y + 40, width: g.contentW, height: 4, stroke: '#111111', strokeWidth: 2 })]);
    else if (kind === 'box') addElements([createShape('rect', { x: g.contentX, y, width: 180, height: 70, fill: '#b91c1c', stroke: '', strokeWidth: 0, cornerRadius: 6 })]);
  };
  const done = () => {
    const r = finishHeaderEdit();
    if (r) toast.success(r.reflowed ? `Header saved — ${r.reflowed} page(s) re-flowed below it.` : 'Header saved. Ctrl+Z undoes it.');
    onDone?.();
  };
  return (
    <div className="absolute bottom-10 left-1/2 z-20 w-[min(760px,calc(100%-24px))] -translate-x-1/2 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 p-[2px] shadow-2xl shadow-fuchsia-600/30">
      <div className="rounded-[14px] bg-white/95 px-4 py-2.5 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-auto min-w-0">
            <div className="text-[14.5px] font-bold text-slate-800">Designing the front-page header</div>
            <div className="text-[12px] leading-snug text-slate-500">
              Add anything from the left bar (Text, Images, Shapes, Colours…) and place it freely. {parts.length} item(s) · header height {heightMm.toFixed(0)} mm
            </div>
          </div>
          <button className="btn-secondary !px-2.5 !py-1.5 text-[12.5px]" title="Add a text box" onClick={() => quick('text')}><Type size={14} />Text</button>
          <button className="btn-secondary !px-2.5 !py-1.5 text-[12.5px]" title="Add a date / edition line (updates automatically)" onClick={() => quick('date')}>Date line</button>
          <button className="btn-secondary !px-2.5 !py-1.5 text-[12.5px]" title="Add a line" onClick={() => quick('line')}><Minus size={14} />Line</button>
          <button className="btn-secondary !px-2.5 !py-1.5 text-[12.5px]" title="Add a coloured box" onClick={() => quick('box')}><Shapes size={14} />Box</button>
          <span className="mx-0.5 h-6 w-px bg-slate-200" />
          <button className="btn-secondary !px-2.5 !py-1.5 text-[12.5px]" onClick={cancelHeaderEdit}><X size={14} />Cancel</button>
          <button className="btn-primary !px-3 !py-1.5 text-[13px]" data-testid="save-header" onClick={done}><Check size={15} />Save header</button>
        </div>
        {!onPage && (
          <button className="mt-1.5 w-full rounded-lg bg-amber-50 px-2 py-1 text-[12px] text-amber-800 ring-1 ring-amber-200" onClick={() => setCurrent(headerEdit.pageIndex)}>
            You are on another page — click to go back to the front page and its header.
          </button>
        )}
        <div className="mt-1 flex items-center gap-1.5 text-[11.5px] text-slate-400"><ImageIcon size={12} />Pictures: use Images in the left bar (drag onto the header). Text can use {'{date}'}, {'{edition}'}, {'{price}'}, {'{pages}'} — they update by themselves.</div>
      </div>
    </div>
  );
}
