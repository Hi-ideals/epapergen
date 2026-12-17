import { useEffect, useMemo, useState } from 'react';
import { Hammer, ImagePlus, X, QrCode } from 'lucide-react';
import Modal from '../../components/Modal';
import MediaPicker from './MediaPicker';
import { useEditor } from '../../stores/editor';
import HeaderPreview from '../HeaderPreview';
import HeaderImageControls from '../HeaderImageControls';
import { mergeSettings } from '@shared/pageSizes.js';
import { MASTHEAD_PRESETS, ZONE_OPTIONS, WEATHER_CONDITIONS } from '@shared/mastheadBuilder.js';
import { FONT_FAMILIES } from '@shared/fonts.js';
import { cssGradient } from '@shared/elements.js';
import { assetUrl } from '../../api/client';
import { qrModules } from '../../lib/qr';

const Field = ({ label, children, hint }) => (
  <div>
    <label className="label">{label}</label>
    {children}
    {hint && <p className="mt-0.5 text-[11.5px] text-slate-400">{hint}</p>}
  </div>
);

const Zone = ({ label, value, options, onChange }) => (
  <Field label={label}>
    <select className="input" value={value || 'none'} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  </Field>
);

export default function MastheadBuilder({ onClose, onApply }) {
  const settings = useEditor((s) => s.settings);
  const [m, setM] = useState(() => structuredClone(settings.masthead));
  const [colors, setColors] = useState(() => ({ ...settings.headerColors }));
  const [pub, setPub] = useState(() => ({ newspaperName: settings.newspaperName, tagline: settings.tagline, edition: settings.edition, price: settings.price }));
  const [picking, setPicking] = useState(false);

  const L = m.layout;
  const d = m.data;
  const setL = (k, v) => setM((x) => ({ ...x, preset: 'custom', layout: { ...x.layout, [k]: v } }));
  const setD = (k, v) => setM((x) => ({ ...x, data: { ...x.data, [k]: v } }));
  const setW = (k, v) => setM((x) => ({ ...x, data: { ...x.data, weather: { ...x.data.weather, [k]: v } } }));
  const setQ = (k, v) => setM((x) => ({ ...x, data: { ...x.data, qr: { ...x.data.qr, [k]: v } } }));
  const uses = (t) => [L.top, L.left, L.right, L.under, L.bottom].includes(t);

  // regenerate the QR code whenever its text changes
  useEffect(() => {
    const t = setTimeout(() => setQ('modules', qrModules(d.qr?.text)), 250);
    return () => clearTimeout(t);
  }, [d.qr?.text]); // eslint-disable-line react-hooks/exhaustive-deps

  const draft = useMemo(() => mergeSettings({ ...settings, ...pub, mastheadStyle: 'builder', masthead: m, headerColors: colors }), [settings, pub, m, colors]);

  const apply = () => onApply({ ...pub, mastheadStyle: 'builder', masthead: { ...m, preset: m.preset || 'custom' }, headerColors: colors });

  return (
    <Modal title="Masthead builder — build your own header" onClose={onClose} width="max-w-[1400px]"
      footer={<>
        <span className="mr-auto self-center text-[12.5px] text-slate-500">Tokens: {'{date} {weekday} {day} {month} {year} {edition} {price} {pages} {website} {paper} {tagline}'}</span>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={apply}><Hammer size={15} />Apply to newspaper</button>
      </>}>
      <div className="grid grid-cols-12 gap-6">
        {/* ------------------------------------------------ live preview */}
        <div className="col-span-12">
          <div className="rounded-xl border border-indigo-100 bg-gradient-to-br from-slate-50 to-indigo-50 p-4">
            <div className="mb-2 flex items-center justify-between">
              <div className="panel-title !mb-0">Live preview</div>
              <div className="flex flex-wrap gap-1.5">
                {MASTHEAD_PRESETS.filter((p) => p.id !== 'canvas').map((p) => (
                  <button key={p.id} onClick={() => setM((x) => ({ ...x, preset: p.id, layout: { ...p.layout } }))}
                    className={`rounded-full px-3 py-1 text-[12.5px] font-semibold transition ${m.preset === p.id ? 'bg-indigo-600 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-indigo-300'}`}>
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-hidden rounded-lg bg-white p-2 shadow-sm ring-1 ring-slate-200">
              <HeaderPreview settings={draft} isFront width={1300} />
            </div>
          </div>
        </div>

        {L.mode === 'image' && (
          <div className="col-span-12 grid grid-cols-12 gap-6">
            <div className="col-span-6 space-y-3">
              <div className="panel-title">Full header image</div>
              <HeaderImageControls m={m} onChange={(patch) => setM((x) => ({ ...x, ...patch, layout: { ...x.layout, ...(patch.layout || {}) } }))} />
            </div>
            <div className="col-span-6 space-y-3">
              <div className="panel-title">Publication details (used by the date line and inner pages)</div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Newspaper name"><input className="input" value={pub.newspaperName} onChange={(e) => setPub({ ...pub, newspaperName: e.target.value })} /></Field>
                <Field label="Edition"><input className="input" value={pub.edition} onChange={(e) => setPub({ ...pub, edition: e.target.value })} /></Field>
                <Field label="Price"><input className="input" value={pub.price} onChange={(e) => setPub({ ...pub, price: e.target.value })} /></Field>
                <Field label="Tagline"><input className="input" value={pub.tagline} onChange={(e) => setPub({ ...pub, tagline: e.target.value })} /></Field>
              </div>
              <p className="rounded-lg bg-fuchsia-50 p-2.5 text-[12.5px] text-fuchsia-900 ring-1 ring-fuchsia-100">To build a header from blocks instead (name, logo, weather, QR…), choose another template above.</p>
            </div>
          </div>
        )}
        {L.mode !== 'image' && <>
        {/* ------------------------------------------------ layout zones */}
        <div className="col-span-4 space-y-3">
          <div className="panel-title">Layout zones</div>
          <Zone label="Top strip" value={L.top} options={ZONE_OPTIONS.top} onChange={(v) => setL('top', v)} />
          <div className="grid grid-cols-2 gap-2">
            <Zone label="Left of title" value={L.left} options={ZONE_OPTIONS.ear} onChange={(v) => setL('left', v)} />
            <Zone label="Right of title" value={L.right} options={ZONE_OPTIONS.ear} onChange={(v) => setL('right', v)} />
          </div>
          <Zone label="Under the title" value={L.under} options={ZONE_OPTIONS.under} onChange={(v) => setL('under', v)} />
          <Zone label="Bottom strip" value={L.bottom} options={ZONE_OPTIONS.bottom} onChange={(v) => setL('bottom', v)} />

          <div className="panel-title !mt-5">Colours</div>
          <div className="grid grid-cols-3 gap-2">
            {[['primary', 'Main'], ['secondary', 'Accent'], ['text', 'On colour']].map(([k, l]) => (
              <Field key={k} label={l}><input type="color" className="h-9 w-full cursor-pointer rounded-lg border" value={colors[k]} onChange={(e) => setColors({ ...colors, [k]: e.target.value })} /></Field>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[13.5px]"><input type="checkbox" className="accent-indigo-600" checked={!!colors.gradient} onChange={(e) => setColors({ ...colors, gradient: e.target.checked })} />Gradient bars and boxes</label>
          <div className="h-3 rounded-full" style={{ background: colors.gradient ? cssGradient({ colors: [colors.primary, colors.secondary], angle: 90 }) : colors.primary }} />
        </div>

        {/* ------------------------------------------------ title */}
        <div className="col-span-4 space-y-3">
          <div className="panel-title">Title — name and/or logo (both optional)</div>
          <div className="grid grid-cols-2 gap-2">
            <label className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-2 text-[13.5px] font-semibold ${m.showText !== false ? 'border-indigo-500 bg-indigo-50 text-indigo-800' : 'border-slate-200 text-slate-500'}`}>
              <input type="checkbox" className="accent-indigo-600" checked={m.showText !== false} onChange={(e) => setM((x) => ({ ...x, showText: e.target.checked }))} />Show name
            </label>
            <label className={`flex cursor-pointer items-center gap-2 rounded-lg border-2 px-3 py-2 text-[13.5px] font-semibold ${m.showLogo ? 'border-indigo-500 bg-indigo-50 text-indigo-800' : 'border-slate-200 text-slate-500'}`}>
              <input type="checkbox" className="accent-indigo-600" checked={!!m.showLogo} onChange={(e) => setM((x) => ({ ...x, showLogo: e.target.checked }))} />Show logo image
            </label>
          </div>
          {m.showText !== false && (
            <>
              <Field label="Newspaper name"><input className="input" value={pub.newspaperName} onChange={(e) => setPub({ ...pub, newspaperName: e.target.value })} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Title font">
                  <select className="input" value={m.titleFont} onChange={(e) => setM((x) => ({ ...x, titleFont: e.target.value }))}>
                    {FONT_FAMILIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                  </select>
                </Field>
                <Field label="Title colour"><input type="color" className="h-[38px] w-full cursor-pointer rounded-lg border" value={m.titleColor || colors.primary} onChange={(e) => setM((x) => ({ ...x, titleColor: e.target.value }))} /></Field>
              </div>
            </>
          )}
          {m.showLogo && (
            <Field label="Logo image" hint="PNG with a transparent background works best.">
              {m.logo?.url ? (
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 rounded-lg border border-slate-200 bg-[repeating-conic-gradient(#f1f5f9_0_25%,#fff_0_50%)] bg-[length:16px_16px] p-2">
                    <img src={assetUrl(m.logo.url)} className="mx-auto h-16 object-contain" alt="" />
                    <button className="absolute right-1 top-1 rounded bg-white p-1 text-red-600 shadow" title="Remove logo" onClick={() => setM((x) => ({ ...x, logo: null }))}><X size={14} /></button>
                  </div>
                  <button className="btn-secondary !px-2 text-[12.5px]" onClick={() => setPicking('logo')}>Replace</button>
                </div>
              ) : <button className="btn-secondary w-full" onClick={() => setPicking('logo')}><ImagePlus size={15} />Upload / choose logo</button>}
            </Field>
          )}
          {m.showLogo && m.showText !== false && (
            <Field label="Logo position">
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-0.5 text-[12.5px] font-semibold">
                {[['left', 'Left of name'], ['right', 'Right of name'], ['above', 'Above name']].map(([v, l]) => (
                  <button key={v} onClick={() => setM((x) => ({ ...x, logoPosition: v }))} className={`rounded-md py-1.5 ${(m.logoPosition || 'left') === v ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>{l}</button>
                ))}
              </div>
            </Field>
          )}
          {m.showText === false && !m.showLogo && <p className="rounded-lg bg-amber-50 p-2 text-[12.5px] text-amber-800">Both are hidden — the title area stays empty.</p>}
          <div className="grid grid-cols-2 gap-2">
            <Field label="Tagline"><input className="input" value={pub.tagline} onChange={(e) => setPub({ ...pub, tagline: e.target.value })} /></Field>
            <Field label="Edition"><input className="input" value={pub.edition} onChange={(e) => setPub({ ...pub, edition: e.target.value })} /></Field>
            <Field label="Price"><input className="input" value={pub.price} onChange={(e) => setPub({ ...pub, price: e.target.value })} /></Field>
            <Field label="Website"><input className="input" value={d.website} onChange={(e) => setD('website', e.target.value)} /></Field>
          </div>
          {uses('label') && <Field label="Coloured label text"><input className="input" value={d.label} onChange={(e) => setD('label', e.target.value)} /></Field>}
          {uses('info') && <Field label="Information bar text"><input className="input" value={d.info} onChange={(e) => setD('info', e.target.value)} /></Field>}
        </div>

        {/* ------------------------------------------------ zone content */}
        <div className="col-span-4 space-y-3">
          <div className="panel-title">Zone content</div>
          {(['text', 'image'].includes(L.left) || ['text', 'image'].includes(L.right)) && (
            <div className="grid grid-cols-2 gap-2">
              {[['left', 'Left box', 'leftText', 'leftImage'], ['right', 'Right box', 'rightText', 'rightImage']].map(([side, label, tk, ik]) => (['text', 'image'].includes(L[side]) ? (
                <div key={side} className="space-y-1.5 rounded-lg bg-slate-50 p-2 ring-1 ring-slate-200">
                  <div className="text-[12.5px] font-bold text-slate-700">{label}</div>
                  {L[side] === 'text' && <textarea className="input-sm" rows={3} placeholder="Text (optional)" value={d[tk]} onChange={(e) => setD(tk, e.target.value)} />}
                  {d[ik]?.url ? (
                    <div className="relative rounded-md border border-slate-200 bg-white p-1">
                      <img src={assetUrl(d[ik].url)} className="mx-auto h-12 object-contain" alt="" />
                      <button className="absolute right-0.5 top-0.5 rounded bg-white p-0.5 text-red-600 shadow" title="Remove image" onClick={() => setD(ik, null)}><X size={12} /></button>
                    </div>
                  ) : <button className="btn-secondary w-full !py-1 text-[12.5px]" onClick={() => setPicking(ik)}><ImagePlus size={13} />Image (optional)</button>}
                </div>
              ) : <div key={side} />))}
            </div>
          )}
          {uses('weather') && (
            <div className="rounded-lg bg-sky-50 p-2.5 ring-1 ring-sky-100">
              <div className="mb-1.5 text-[12.5px] font-bold text-sky-800">Weather</div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="City"><input className="input-sm" value={d.weather.city} onChange={(e) => setW('city', e.target.value)} /></Field>
                <Field label="Condition">
                  <select className="input-sm" value={d.weather.condition} onChange={(e) => setW('condition', e.target.value)}>{WEATHER_CONDITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                </Field>
                <Field label="Temperature"><input className="input-sm" value={d.weather.temp} onChange={(e) => setW('temp', e.target.value)} /></Field>
                <div className="grid grid-cols-2 gap-1">
                  <Field label="High"><input className="input-sm" value={d.weather.hi} onChange={(e) => setW('hi', e.target.value)} /></Field>
                  <Field label="Low"><input className="input-sm" value={d.weather.lo} onChange={(e) => setW('lo', e.target.value)} /></Field>
                </div>
              </div>
            </div>
          )}
          {uses('qr') && (
            <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200">
              <div className="mb-1.5 flex items-center gap-1 text-[12.5px] font-bold text-slate-700"><QrCode size={14} />QR code</div>
              <Field label="Link encoded in the QR code"><input className="input-sm" value={d.qr.text} onChange={(e) => setQ('text', e.target.value)} /></Field>
              <Field label="Caption"><input className="input-sm" value={d.qr.caption} onChange={(e) => setQ('caption', e.target.value)} /></Field>
              <p className="mt-1 text-[11.5px] text-slate-400">{d.qr.modules ? `Generated: ${d.qr.modules.length}×${d.qr.modules.length} modules (scannable in print)` : 'Enter a link to generate the code.'}</p>
            </div>
          )}
          {(uses('links')) && (
            <div className="rounded-lg bg-slate-50 p-2.5 ring-1 ring-slate-200">
              <div className="mb-1.5 text-[12.5px] font-bold text-slate-700">Social links (leave empty to hide)</div>
              <div className="grid grid-cols-2 gap-2">
                {[['facebook', 'Facebook'], ['x', 'X / Twitter'], ['instagram', 'Instagram'], ['youtube', 'YouTube']].map(([k, l]) => (
                  <Field key={k} label={l}><input className="input-sm" value={d[k] || ''} onChange={(e) => setD(k, e.target.value)} /></Field>
                ))}
              </div>
            </div>
          )}
          {(uses('headlines') || uses('picture')) && (
            <p className="rounded-lg bg-indigo-50 p-2.5 text-[12.5px] text-indigo-900 ring-1 ring-indigo-100">
              <b>Headline &amp; picture teasers</b> are picked automatically from your articles (stories on inside pages first, by priority) and show the page they are on. Page numbers update when you move pages.
            </p>
          )}
          {!['text', 'image', 'weather', 'qr', 'links', 'headlines', 'picture'].some(uses) && <p className="text-[13px] text-slate-400">Choose zones on the left to add content blocks.</p>}
        </div>
        </>}
      </div>
      {picking && <MediaPicker kind="other" onClose={() => setPicking(false)} onSelect={(md) => {
        const img = { id: md.id, url: md.url, original_url: md.original_url, width: md.width, height: md.height };
        if (picking === 'logo') setM((x) => ({ ...x, logo: img, showLogo: true }));
        else setD(picking, img);
        setPicking(false);
      }} />}
    </Modal>
  );
}
