// Controls for the "Full header image" masthead: upload / replace the picture, width, height,
// optional date line and bottom strip, and whether inner pages use it too.
import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import MediaPicker from './dialogs/MediaPicker';
import { assetUrl } from '../api/client';

const Seg = ({ value, options, onChange }) => (
  <div className={`grid gap-1 rounded-lg bg-slate-100 p-0.5 text-[12.5px] font-semibold`} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
    {options.map(([v, l]) => (
      <button key={v} type="button" onClick={() => onChange(v)} className={`rounded-md px-1 py-1.5 ${value === v ? 'bg-white text-indigo-700 shadow' : 'text-slate-500 hover:text-slate-700'}`}>{l}</button>
    ))}
  </div>
);

/**
 * m: the masthead settings object; onChange(patch) merges a patch into it
 * (layout patches go in patch.layout).
 */
export default function HeaderImageControls({ m, onChange, compact = false }) {
  const [picking, setPicking] = useState(false);
  const img = m.headerImage;
  const L = m.layout || {};
  const hMm = Number(m.headerImageHeightMm) || 0;
  return (
    <div className="space-y-2.5">
      {img?.url ? (
        <div className="flex items-center gap-2">
          <div className="relative flex-1 rounded-lg border border-slate-200 bg-[repeating-conic-gradient(#f1f5f9_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-1.5">
            <img src={assetUrl(img.url)} className={`mx-auto w-full object-contain ${compact ? 'max-h-14' : 'max-h-20'}`} alt="" />
            <button type="button" className="absolute right-1 top-1 rounded bg-white p-1 text-red-600 shadow" title="Remove header image" onClick={() => onChange({ headerImage: null })}><X size={14} /></button>
          </div>
          <button type="button" className="btn-secondary !px-2 text-[12.5px]" onClick={() => setPicking(true)}>Replace</button>
        </div>
      ) : (
        <button type="button" className="btn-primary w-full" onClick={() => setPicking(true)}><ImagePlus size={15} />Upload header image</button>
      )}
      <p className="text-[11.5px] leading-snug text-slate-400">
        Design the complete header elsewhere (Photoshop, Canva, CorelDRAW…) and upload it as PNG or JPG.
        Best size: the page width at 300 DPI, e.g. 3300 px wide for A3 (about 3500 px for edge to edge).
      </p>

      <div>
        <label className="label">Width</label>
        <Seg value={m.headerImageWidth || 'content'} options={[['content', 'Between margins'], ['page', 'Edge to edge']]} onChange={(v) => onChange({ headerImageWidth: v })} />
      </div>
      <div>
        <label className="label">Height</label>
        <div className="flex items-center gap-2">
          <Seg value={hMm > 0 ? 'fixed' : 'auto'} options={[['auto', 'From picture'], ['fixed', 'Fixed']]} onChange={(v) => onChange({ headerImageHeightMm: v === 'auto' ? 0 : hMm || 50 })} />
          {hMm > 0 && (
            <div className="relative w-28 shrink-0">
              <input type="number" min={10} max={200} step={1} className="input !pr-9" value={hMm} onChange={(e) => onChange({ headerImageHeightMm: Math.max(10, Number(e.target.value) || 10) })} />
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11.5px] text-slate-400">mm</span>
            </div>
          )}
        </div>
        {hMm > 0 && <p className="mt-0.5 text-[11.5px] text-slate-400">The picture is cropped to fill this height.</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Under the picture</label>
          <select className="input" value={L.under === 'dateline' ? 'dateline' : 'none'} onChange={(e) => onChange({ layout: { under: e.target.value } })}>
            <option value="none">Nothing</option>
            <option value="dateline">Date line</option>
          </select>
        </div>
        <div>
          <label className="label">Bottom line</label>
          <select className="input" value={L.bottom || 'none'} onChange={(e) => onChange({ layout: { bottom: e.target.value } })}>
            <option value="nothing">Nothing</option>
            <option value="none">Thin rule</option>
            <option value="rule">Double rule</option>
            <option value="bar">Coloured bar</option>
          </select>
        </div>
      </div>
      <label className="flex items-center gap-2 text-[13.5px] text-slate-700">
        <input type="checkbox" className="accent-indigo-600" checked={!!m.headerImageInner} onChange={(e) => onChange({ headerImageInner: e.target.checked })} />
        Also use it at the top of inner pages (smaller)
      </label>
      {picking && <MediaPicker kind="other" onClose={() => setPicking(false)} onSelect={(md) => {
        onChange({ headerImage: { id: md.id, url: md.url, original_url: md.original_url, width: md.width, height: md.height } });
        setPicking(false);
      }} />}
    </div>
  );
}
