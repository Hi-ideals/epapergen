import { memo, useMemo, useState } from 'react';
import { Stage, Layer, Group } from 'react-konva';
import { Check, Wand2, AlertTriangle, Hammer, RefreshCw, ImageIcon, PenTool, Copy, FilePlus2 } from 'lucide-react';
import { useEditor } from '../../stores/editor';
import { toast } from '../../stores/ui';
import { MASTHEAD_STYLES, INNER_HEADER_STYLES, buildPageChrome } from '@shared/headers.js';
import { MASTHEAD_PRESETS, fillTeaserElements } from '@shared/mastheadBuilder.js';
import { articlePageMap } from '@shared/elements.js';
import { ensureQr } from '../../lib/qr';
import { PAGE_TOP_PRESETS } from '@shared/pageTopBuilder.js';
import PageTopBuilder from '../dialogs/PageTopBuilder';
import MastheadBuilder from '../dialogs/MastheadBuilder';
import HeaderPreview from '../HeaderPreview';
import HeaderImageControls from '../HeaderImageControls';
import { computeGeometry, mergeSettings } from '@shared/pageSizes.js';
import { pageVars, cssGradient } from '@shared/elements.js';
import { measurer } from '../../lib/measure';
import { ElementBody } from '../nodes';

const SCHEMES = [
  { name: 'Navy & Blue', primary: '#0f1b33', secondary: '#2563eb', text: '#ffffff' },
  { name: 'Crimson', primary: '#991b1b', secondary: '#f97316', text: '#ffffff' },
  { name: 'Royal Purple', primary: '#4c1d95', secondary: '#db2777', text: '#ffffff' },
  { name: 'Forest', primary: '#14532d', secondary: '#65a30d', text: '#ffffff' },
  { name: 'Ocean', primary: '#0c4a6e', secondary: '#06b6d4', text: '#ffffff' },
  { name: 'Black & Gold', primary: '#111827', secondary: '#b45309', text: '#fde68a' },
  { name: 'ಕನ್ನಡ Flag', primary: '#dc2626', secondary: '#facc15', text: '#ffffff' },
  { name: 'Saffron', primary: '#c2410c', secondary: '#f59e0b', text: '#ffffff' },
];

function StyleCard({ active, title, description, onClick, children }) {
  return (
    <button onClick={onClick}
      className={`group relative block w-full overflow-hidden rounded-xl border-2 bg-white text-left transition ${active ? 'border-indigo-500 shadow-lg shadow-indigo-500/15' : 'border-slate-200 hover:border-indigo-300 hover:shadow-md'}`}>
      <div className="border-b border-slate-100 bg-white p-1.5">{children}</div>
      <div className="px-3 py-2">
        <div className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-800">{title}{active && <Check size={15} className="text-indigo-600" />}</div>
        <div className="text-[12px] leading-snug text-slate-500">{description}</div>
      </div>
    </button>
  );
}

export default function HeadersPanel({ onGenerate }) {
  const { settings, applyHeaderSettings, refreshTeasers } = useEditor();
  const [warn, setWarn] = useState(0);
  const [building, setBuilding] = useState(false);
  const usePreset = (preset) => apply({ mastheadStyle: 'builder', masthead: ensureQr({ ...settings.masthead, preset: preset.id, layout: { ...preset.layout } }) });
  const isBuilder = settings.mastheadStyle === 'builder';
  const imagePreset = MASTHEAD_PRESETS.find((p) => p.id === 'image');
  const isImage = isBuilder && settings.masthead.layout?.mode === 'image';
  const isCanvas = isBuilder && settings.masthead.layout?.mode === 'canvas';
  const { startHeaderEdit, headerEdit } = useEditor();
  const design = (blank) => {
    startHeaderEdit({ blank });
    toast.info('Design the header right on the page, then click “Save header” in the bar under the page.');
  };
  const [buildingTop, setBuildingTop] = useState(false);
  const pagesList = useEditor((st) => st.pages);
  const sampleSection = pagesList.find((p) => !p.is_front && p.section)?.section || 'SPORTS';
  const isTopBuilder = settings.innerHeaderStyle === 'builder';
  const useTopPreset = (preset) => apply({ innerHeaderStyle: 'builder', pageTop: { ...settings.pageTop, preset: preset.id, layout: { ...preset.layout } } });
  const hc = settings.headerColors;
  const apply = (patch, key) => {
    const r = applyHeaderSettings(patch, key);
    setWarn(r.overlaps);
    if (r.reflowed && !key) toast.info(`Header size changed — ${r.reflowed} page(s) re-flowed so no story sits under the header. Ctrl+Z undoes it.`);
    else if (r.shifted && !key) toast.info(`Header size changed — content on ${r.shifted} page(s) moved to sit below the new header.`);
  };
  const variant = (patch) => mergeSettings({ ...settings, ...patch });
  return (
    <div className="space-y-5">
      <p className="text-[14px] text-slate-500">Pick a header template. It is applied to every page instantly (Ctrl+Z to undo) and used by AUTO GENERATE.</p>
      {warn > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[12.5px] text-amber-900">
          <div className="mb-1 flex items-center gap-1.5 font-semibold"><AlertTriangle size={14} />This header is taller than the previous one</div>
          {warn} element(s) no longer fit between the header and the footer. Re-flow the pages so everything fits again.
          <button className="btn-primary mt-2 w-full !py-1 text-xs" onClick={() => onGenerate?.({ mode: 'auto' })}><Wand2 size={13} />Re-flow with AUTO GENERATE</button>
        </div>
      )}

      <label className="flex items-start gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-[12.5px] text-indigo-900 ring-1 ring-indigo-100">
        <input type="checkbox" className="mt-0.5 accent-indigo-600" checked={settings.autoReflow !== false} onChange={(e) => applyHeaderSettings({ autoReflow: e.target.checked })} />
        <span><b>Keep stories clear of the header.</b> When a header gets taller or shorter, auto-generated pages are re-flowed (hand-made pages are moved down).</span>
      </label>

      <section>
        <div className="panel-title">Choose a template</div>
        <div className="space-y-2.5">
          <button onClick={() => setBuilding(true)}
            className={`group block w-full overflow-hidden rounded-xl border-2 text-left transition ${isBuilder && settings.masthead.preset === 'custom' ? 'border-emerald-500 bg-emerald-50/60 shadow-lg shadow-emerald-500/15' : 'border-dashed border-emerald-300 bg-emerald-50/40 hover:border-emerald-500'}`}>
            <div className="border-b border-emerald-100 bg-white p-1.5"><HeaderPreview settings={mergeSettings({ ...settings, mastheadStyle: 'builder' })} isFront /></div>
            <div className="px-3 py-2">
              <div className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-800"><Hammer size={14} className="text-emerald-600" />Build your own{isBuilder && settings.masthead.preset === 'custom' && <Check size={15} className="text-emerald-600" />}</div>
              <div className="text-[12px] leading-snug text-slate-500">Your own masthead: choose what goes in every zone, add a logo, weather, QR code and links.</div>
            </div>
          </button>
          {/* free-form: design the header on the page with any text, images, shapes, lines */}
          <div className={`overflow-hidden rounded-xl border-2 transition ${isCanvas ? 'border-amber-500 bg-amber-50/50 shadow-lg shadow-amber-500/15' : 'border-dashed border-amber-300 bg-amber-50/30'}`}>
            {isCanvas && (
              <div className="border-b border-amber-100 bg-white p-1.5"><HeaderPreview settings={settings} isFront /></div>
            )}
            <div className="px-3 py-2">
              <div className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-800"><PenTool size={14} className="text-amber-600" />Design your own (free-form){isCanvas && <Check size={15} className="text-amber-600" />}</div>
              <div className="text-[12px] leading-snug text-slate-500">Totally custom: put your own text, images, logos, shapes and lines anywhere in the header, right on the page.</div>
              {headerEdit ? (
                <p className="mt-2 rounded-lg bg-fuchsia-50 px-2 py-1.5 text-[12px] font-semibold text-fuchsia-800">Designing now — click “Save header” in the bar under the page.</p>
              ) : isCanvas ? (
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button className="btn-primary !py-1.5 text-[12.5px]" onClick={() => design(false)}><PenTool size={13} />Edit on page</button>
                  <button className="btn-secondary !py-1.5 text-[12.5px]" onClick={() => design(true)}><FilePlus2 size={13} />Start blank</button>
                </div>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button className="btn-primary !py-1.5 text-[12.5px]" title="Start from the header you have now and change anything" onClick={() => design(false)}><Copy size={13} />From current</button>
                  <button className="btn-secondary !py-1.5 text-[12.5px]" onClick={() => design(true)}><FilePlus2 size={13} />Start blank</button>
                </div>
              )}
            </div>
          </div>

          {/* full header image: a complete header designed elsewhere */}
          <div className={`overflow-hidden rounded-xl border-2 transition ${isImage ? 'border-fuchsia-500 bg-fuchsia-50/50 shadow-lg shadow-fuchsia-500/15' : 'border-dashed border-fuchsia-300 bg-fuchsia-50/30'}`}>
            <button className="block w-full text-left" onClick={() => !isImage && usePreset(imagePreset)}>
              <div className="border-b border-fuchsia-100 bg-white p-1.5"><HeaderPreview settings={mergeSettings({ ...settings, mastheadStyle: 'builder', masthead: { ...settings.masthead, preset: 'image', layout: { ...imagePreset.layout, ...(isImage ? settings.masthead.layout : {}) } } })} isFront /></div>
              <div className="px-3 py-2">
                <div className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-800"><ImageIcon size={14} className="text-fuchsia-600" />Full header image{isImage && <Check size={15} className="text-fuchsia-600" />}</div>
                <div className="text-[12px] leading-snug text-slate-500">{imagePreset.description}</div>
              </div>
            </button>
            {isImage && (
              <div className="border-t border-fuchsia-100 bg-white px-3 py-3">
                <HeaderImageControls m={settings.masthead} onChange={(patch) => apply({ mastheadStyle: 'builder', masthead: { ...settings.masthead, ...patch, layout: { ...settings.masthead.layout, ...(patch.layout || {}) } } }, patch.headerImageHeightMm !== undefined && Object.keys(patch).length === 1 ? 'himg-h' : undefined)} />
              </div>
            )}
          </div>
          {MASTHEAD_PRESETS.filter((p) => p.id !== 'image' && p.id !== 'canvas').map((p) => (
            <StyleCard key={p.id} active={isBuilder && settings.masthead.preset === p.id} title={p.name} description={p.description} onClick={() => usePreset(p)}>
              <HeaderPreview settings={mergeSettings({ ...settings, mastheadStyle: 'builder', masthead: { ...settings.masthead, layout: p.layout } })} isFront />
            </StyleCard>
          ))}
        </div>
        {isBuilder && !isImage && !isCanvas && (
          <div className="mt-2 flex gap-2">
            <button className="btn-secondary flex-1 !py-1.5 text-[13px]" onClick={() => setBuilding(true)}><Hammer size={13} />Customise</button>
            <button className="btn-secondary flex-1 !py-1.5 text-[13px]" title="Pick the headline teasers again from the current pages" onClick={refreshTeasers}><RefreshCw size={13} />Refresh teasers</button>
          </div>
        )}
      </section>

      <section>
        <div className="panel-title">Colours</div>
        <div className="mb-2 grid grid-cols-4 gap-1.5">
          {SCHEMES.map((sc) => (
            <button key={sc.name} title={sc.name} onClick={() => apply({ headerColors: { primary: sc.primary, secondary: sc.secondary, text: sc.text } })}
              className={`h-9 rounded-lg shadow-sm ring-1 ring-slate-200 transition hover:scale-105 ${hc.primary === sc.primary && hc.secondary === sc.secondary ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}`}
              style={{ background: cssGradient({ colors: [sc.primary, sc.secondary], angle: 135 }) }} />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[['primary', 'Main'], ['secondary', 'Accent'], ['text', 'Text']].map(([k, l]) => (
            <label key={k} className="text-[12px] font-semibold text-slate-600">{l}
              <input type="color" className="mt-0.5 block h-9 w-full cursor-pointer rounded-lg border border-slate-300" value={hc[k]} onChange={(e) => apply({ headerColors: { [k]: e.target.value } }, `hc-${k}`)} />
            </label>
          ))}
        </div>
        <label className="mt-2 flex items-center gap-2 text-[14px] text-slate-700">
          <input type="checkbox" className="accent-indigo-600" checked={!!hc.gradient} onChange={(e) => apply({ headerColors: { gradient: e.target.checked } })} />
          Use gradient (main → accent) on colour bands
        </label>
      </section>

      <section>
        <div className="panel-title">Publication details</div>
        <div className="space-y-1.5">
          <input className="input" value={settings.newspaperName} onChange={(e) => apply({ newspaperName: e.target.value }, 'hname')} placeholder="Newspaper name" />
          <input className="input" value={settings.tagline} onChange={(e) => apply({ tagline: e.target.value }, 'htag')} placeholder="Tagline" />
          <div className="grid grid-cols-2 gap-1.5">
            <input className="input" value={settings.edition} onChange={(e) => apply({ edition: e.target.value }, 'hed')} placeholder="Edition" />
            <input className="input" value={settings.price} onChange={(e) => apply({ price: e.target.value }, 'hprice')} placeholder="Price" />
          </div>
        </div>
      </section>

      <section>
        <div className="panel-title">Classic mastheads ({MASTHEAD_STYLES.length})</div>
        <div className="space-y-2.5">
          {MASTHEAD_STYLES.map((m) => (
            <StyleCard key={m.id} active={settings.mastheadStyle === m.id} title={m.name} description={m.description} onClick={() => apply({ mastheadStyle: m.id })}>
              <HeaderPreview settings={variant({ mastheadStyle: m.id })} isFront />
            </StyleCard>
          ))}
        </div>
      </section>

      <section>
        <div className="panel-title">Inner page top (pages 2, 3, 4 …)</div>
        <p className="mb-2 text-[12.5px] text-slate-500">Paper name, page name, date and page number. Set each page's name in <b>Page properties</b> (right panel) — e.g. बिहार, SPORTS.</p>
        <div className="space-y-2.5">
          <button onClick={() => setBuildingTop(true)}
            className={`group block w-full overflow-hidden rounded-xl border-2 text-left transition ${isTopBuilder && settings.pageTop.preset === 'custom' ? 'border-emerald-500 bg-emerald-50/60 shadow-lg shadow-emerald-500/15' : 'border-dashed border-emerald-300 bg-emerald-50/40 hover:border-emerald-500'}`}>
            <div className="border-b border-emerald-100 bg-white p-1.5"><HeaderPreview settings={mergeSettings({ ...settings, innerHeaderStyle: 'builder' })} isFront={false} pageNumber={2} section={sampleSection} /></div>
            <div className="px-3 py-2">
              <div className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-800"><Hammer size={14} className="text-emerald-600" />Build your own{isTopBuilder && settings.pageTop.preset === 'custom' && <Check size={15} className="text-emerald-600" />}</div>
              <div className="text-[12px] leading-snug text-slate-500">Your own page top: choose the left, centre and right blocks, size, band and rules.</div>
            </div>
          </button>
          {PAGE_TOP_PRESETS.map((p) => (
            <StyleCard key={p.id} active={isTopBuilder && settings.pageTop.preset === p.id} title={p.name} description={p.description} onClick={() => useTopPreset(p)}>
              <HeaderPreview settings={mergeSettings({ ...settings, innerHeaderStyle: 'builder', pageTop: { ...settings.pageTop, layout: p.layout } })} isFront={false} pageNumber={2} section={sampleSection} />
            </StyleCard>
          ))}
        </div>
        {isTopBuilder && <button className="btn-secondary mt-2 w-full !py-1.5 text-[13px]" onClick={() => setBuildingTop(true)}><Hammer size={13} />Customise page top</button>}
      </section>

      <section>
        <div className="panel-title">Classic page tops ({INNER_HEADER_STYLES.length})</div>
        <div className="space-y-2.5">
          {INNER_HEADER_STYLES.map((m) => (
            <StyleCard key={m.id} active={settings.innerHeaderStyle === m.id} title={m.name} description={m.description} onClick={() => apply({ innerHeaderStyle: m.id })}>
              <HeaderPreview settings={variant({ innerHeaderStyle: m.id })} isFront={false} />
            </StyleCard>
          ))}
        </div>
      </section>
      {buildingTop && <PageTopBuilder section={sampleSection} onClose={() => setBuildingTop(false)} onApply={(patch) => { apply(patch); setBuildingTop(false); }} />}
      {building && <MastheadBuilder onClose={() => setBuilding(false)} onApply={(patch) => { apply(patch); setBuilding(false); }} />}
    </div>
  );
}
