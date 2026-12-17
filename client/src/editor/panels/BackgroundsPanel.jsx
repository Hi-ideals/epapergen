import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { useEditor } from '../../stores/editor';
import { assetUrl } from '../../api/client';
import MediaPicker from '../dialogs/MediaPicker';
import GradientPicker from '../../components/GradientPicker';

export default function BackgroundsPanel() {
  const { pages, current, setBackground } = useEditor();
  const [all, setAll] = useState(false);
  const [picking, setPicking] = useState(false);
  const bg = pages[current]?.background || {};
  return (
    <div>
      <label className="mb-3 flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-[14px] font-medium text-indigo-900">
        <input type="checkbox" className="accent-indigo-600" checked={all} onChange={(e) => setAll(e.target.checked)} />Apply to all pages
      </label>
      <div className="panel-title">Colour or gradient</div>
      <GradientPicker value={{ color: bg.color || '#ffffff', gradient: bg.gradient || null }} onChange={(v) => setBackground({ color: v.color || '#ffffff', gradient: v.gradient }, all)} />
      <p className="mt-2 text-[12px] text-slate-500">Tip: light gradients such as <b>Newsprint</b>, <b>Peach</b> or <b>Mint</b> keep body text readable.</p>
      <div className="panel-title mt-5">Background image</div>
      {bg.image ? (
        <div className="mb-2">
          <img src={assetUrl(bg.image)} className="mb-2 h-28 w-full rounded-lg object-cover" alt="" />
          <label className="label">Opacity {Math.round((bg.opacity ?? 1) * 100)}%</label>
          <input type="range" min={0.05} max={1} step={0.05} value={bg.opacity ?? 1} onChange={(e) => setBackground({ opacity: Number(e.target.value) }, all)} className="w-full accent-indigo-600" />
          <button className="btn-secondary mt-2 w-full" onClick={() => setBackground({ image: null }, all)}><X size={14} />Remove image</button>
        </div>
      ) : null}
      <button className="btn-secondary w-full" onClick={() => setPicking(true)}><ImagePlus size={14} />Choose image</button>
      {picking && <MediaPicker kind="background" onClose={() => setPicking(false)} onSelect={(m) => { setBackground({ image: m.url, opacity: bg.opacity ?? 0.25 }, all); setPicking(false); }} />}
    </div>
  );
}
