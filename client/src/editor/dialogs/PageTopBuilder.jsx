import { useMemo, useState } from 'react';
import { Hammer } from 'lucide-react';
import Modal from '../../components/Modal';
import HeaderPreview from '../HeaderPreview';
import { useEditor } from '../../stores/editor';
import { mergeSettings } from '@shared/pageSizes.js';
import { PAGE_TOP_PRESETS, PAGE_TOP_BLOCKS, PAGE_TOP_RULES, PAGE_TOP_SIZES } from '@shared/pageTopBuilder.js';

const Select = ({ label, value, options, onChange }) => (
  <div>
    <label className="label">{label}</label>
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </div>
);

/** "Build your own" inner page top with live previews of an even and an odd page. */
export default function PageTopBuilder({ section: initialSection = 'SPORTS', onClose, onApply }) {
  const settings = useEditor((s) => s.settings);
  const [cfg, setCfg] = useState(() => ({ ...settings.pageTop, layout: { ...settings.pageTop.layout } }));
  const [colors, setColors] = useState(() => ({ ...settings.headerColors }));
  const [sample, setSample] = useState(initialSection);
  const L = cfg.layout;
  const set = (k, v) => setCfg((c) => ({ ...c, preset: 'custom', layout: { ...c.layout, [k]: v } }));
  const draft = useMemo(() => mergeSettings({ ...settings, innerHeaderStyle: 'builder', pageTop: cfg, headerColors: colors }), [settings, cfg, colors]);

  return (
    <Modal title="Inner page top builder" onClose={onClose} width="max-w-[1300px]"
      footer={<>
        <span className="mr-auto self-center text-[12.5px] text-slate-500">The page name comes from each page's <b>Page name in header</b> field (Page properties).</span>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={() => onApply({ innerHeaderStyle: 'builder', pageTop: cfg, headerColors: colors })}><Hammer size={15} />Apply to all inner pages</button>
      </>}>
      <div className="space-y-5">
        <div className="rounded-xl border border-indigo-100 bg-gradient-to-br from-slate-50 to-indigo-50 p-4">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div className="panel-title !mb-0 mr-2">Live preview</div>
            {PAGE_TOP_PRESETS.map((p) => (
              <button key={p.id} onClick={() => setCfg({ preset: p.id, layout: { ...p.layout } })}
                className={`rounded-full px-3 py-1 text-[12.5px] font-semibold transition ${cfg.preset === p.id ? 'bg-indigo-600 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-indigo-300'}`}>{p.name}</button>
            ))}
            <label className="ml-auto flex items-center gap-2 text-[13px] text-slate-600">Sample page name
              <input className="input-sm w-40" value={sample} onChange={(e) => setSample(e.target.value)} />
            </label>
          </div>
          <div className="space-y-2">
            {[2, 3].map((n) => (
              <div key={n}>
                <div className="mb-0.5 text-[11.5px] font-semibold text-slate-400">Page {n} ({n % 2 ? 'odd / right-hand' : 'even / left-hand'})</div>
                <div className="overflow-hidden rounded-lg bg-white p-2 shadow-sm ring-1 ring-slate-200"><HeaderPreview settings={draft} isFront={false} pageNumber={n} section={sample} width={1200} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-4">
          <Select label="Left block" value={L.left} options={PAGE_TOP_BLOCKS} onChange={(v) => set('left', v)} />
          <Select label="Centre block" value={L.center} options={PAGE_TOP_BLOCKS} onChange={(v) => set('center', v)} />
          <Select label="Right block" value={L.right} options={PAGE_TOP_BLOCKS} onChange={(v) => set('right', v)} />
          <Select label="Height" value={L.size} options={PAGE_TOP_SIZES} onChange={(v) => set('size', v)} />
          <Select label="Rule underneath" value={L.rule} options={PAGE_TOP_RULES} onChange={(v) => set('rule', v)} />
          <Select label="Second row" value={L.secondRow} options={[['none', 'Nothing'], ['centredName', 'Page name centred between rules']]} onChange={(v) => set('secondRow', v)} />
          <div className="col-span-2 flex flex-col justify-end gap-2 pb-1 text-[14px]">
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-indigo-600" checked={!!L.band} onChange={(e) => set('band', e.target.checked)} />Coloured band behind the row</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-indigo-600" checked={!!L.outer} onChange={(e) => set('outer', e.target.checked)} />Swap left/right on odd pages (page number on the outer edge)</label>
          </div>
          <div className="col-span-4 flex flex-wrap items-end gap-4">
            {[['primary', 'Main colour'], ['secondary', 'Accent'], ['text', 'Text on colour']].map(([k, l]) => (
              <label key={k} className="text-[13px] font-semibold text-slate-600">{l}
                <input type="color" className="mt-1 block h-9 w-24 cursor-pointer rounded-lg border" value={colors[k]} onChange={(e) => setColors({ ...colors, [k]: e.target.value })} />
              </label>
            ))}
            <label className="flex items-center gap-2 pb-2 text-[14px]"><input type="checkbox" className="accent-indigo-600" checked={!!colors.gradient} onChange={(e) => setColors({ ...colors, gradient: e.target.checked })} />Gradient</label>
            <p className="pb-2 text-[12px] text-slate-400">Colours are shared with the front-page masthead. A logo set in the masthead builder is reused for “Paper name / logo”.</p>
          </div>
        </div>
      </div>
    </Modal>
  );
}
