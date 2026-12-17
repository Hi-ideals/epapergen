import { useState } from 'react';
import {
  Lock, Unlock, Copy, Trash2, ArrowUpToLine, ArrowDownToLine, ChevronUp, ChevronDown, AlignLeft, AlignCenter, AlignRight,
  AlignStartVertical, AlignCenterVertical, AlignEndVertical, AlignStartHorizontal, AlignCenterHorizontal, AlignEndHorizontal, Pencil, Group as GroupIcon, ImagePlus, Eye, EyeOff,
  AlignHorizontalSpaceAround, AlignVerticalSpaceAround,
} from 'lucide-react';
import { useEditor } from '../stores/editor';
import { toast } from '../stores/ui';
import { FONT_FAMILIES } from '@shared/fonts.js';
import { toMm, fromMm } from '../lib/units';
import MediaPicker from './dialogs/MediaPicker';
import { assetUrl } from '../api/client';
import GradientPicker from '../components/GradientPicker';
import { MASTHEAD_PRESETS } from '@shared/mastheadBuilder.js';

/** Shown when the masthead title / logo / side boxes are selected: name and logo, both optional. */
function MastheadTitleSection({ el }) {
  const settings = useEditor((s) => s.settings);
  const applyHeaderSettings = useEditor((s) => s.applyHeaderSettings);
  const [picking, setPicking] = useState(null);
  const m = settings.masthead;
  const L = m.layout || {};
  const isBuilder = settings.mastheadStyle === 'builder';
  const report = (r, key) => {
    if (key) return;
    if (r.reflowed) toast.info(`Header size changed — ${r.reflowed} page(s) re-flowed so no story sits under the header. Ctrl+Z undoes it.`);
    else if (r.overlaps) toast.warn(`${r.overlaps} element(s) no longer fit below the new header. Use AUTO GENERATE to re-flow.`);
  };
  const setM = (patch, key) => report(applyHeaderSettings({ masthead: { ...m, ...patch } }, key), key);
  const setData = (patch) => report(applyHeaderSettings({ masthead: { ...m, data: { ...m.data, ...patch } } }));
  if (!isBuilder) {
    return (
      <div className="border-b border-indigo-50 bg-amber-50/60 px-4 py-3.5">
        <div className="panel-title">Masthead title</div>
        <p className="mb-2 text-[12.5px] text-slate-600">This classic masthead shows the name only. Switch to a masthead template to add a logo image (name and logo are both optional).</p>
        <button className="btn-primary w-full !py-1.5 text-[13px]" onClick={() => applyHeaderSettings({ mastheadStyle: 'builder', masthead: { ...m, preset: 'clean', layout: { ...MASTHEAD_PRESETS.find((p) => p.id === 'clean').layout } } })}>Use “Clean” template with logo option</button>
      </div>
    );
  }
  const sideImg = (side) => (side === 'left' ? m.data?.leftImage : m.data?.rightImage);
  return (
    <div className="border-b border-indigo-50 bg-gradient-to-b from-indigo-50/70 to-white px-4 py-3.5">
      <div className="panel-title">Masthead title — name and/or logo</div>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <label className={`flex cursor-pointer items-center gap-1.5 rounded-lg border-2 px-2 py-1.5 text-[13px] font-semibold ${m.showText !== false ? 'border-indigo-500 bg-white text-indigo-800' : 'border-slate-200 text-slate-500'}`}>
          <input type="checkbox" className="accent-indigo-600" checked={m.showText !== false} onChange={(e) => setM({ showText: e.target.checked })} />Name
        </label>
        <label className={`flex cursor-pointer items-center gap-1.5 rounded-lg border-2 px-2 py-1.5 text-[13px] font-semibold ${m.showLogo ? 'border-indigo-500 bg-white text-indigo-800' : 'border-slate-200 text-slate-500'}`}>
          <input type="checkbox" className="accent-indigo-600" checked={!!m.showLogo} onChange={(e) => (e.target.checked && !m.logo ? setPicking('logo') : setM({ showLogo: e.target.checked }))} />Logo image
        </label>
      </div>
      {m.showText !== false && (
        <input className="input-sm mb-2" value={settings.newspaperName} placeholder="Newspaper name" onChange={(e) => applyHeaderSettings({ newspaperName: e.target.value }, 'mt-name')} />
      )}
      {m.logo?.url ? (
        <div className="mb-2 flex items-center gap-2">
          <img src={assetUrl(m.logo.url)} className="h-12 w-20 rounded border border-slate-200 bg-white object-contain p-1" alt="" />
          <div className="flex flex-1 flex-col gap-1">
            <button className="btn-secondary !py-1 text-[12.5px]" onClick={() => setPicking('logo')}><ImagePlus size={13} />Replace logo</button>
            <button className="btn-ghost !py-0.5 text-[12px] text-red-600" onClick={() => setM({ logo: null, showLogo: false })}>Remove logo</button>
          </div>
        </div>
      ) : (
        <button className="btn-secondary mb-2 w-full !py-1.5 text-[13px]" onClick={() => setPicking('logo')}><ImagePlus size={14} />Upload / choose logo image</button>
      )}
      {m.showLogo && m.logo && m.showText !== false && (
        <div className="mb-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-0.5 text-[12px] font-semibold">
          {[['left', 'Logo left'], ['right', 'Logo right'], ['above', 'Logo above']].map(([v, l]) => (
            <button key={v} onClick={() => setM({ logoPosition: v })} className={`rounded-md py-1 ${(m.logoPosition || 'left') === v ? 'bg-white text-indigo-700 shadow' : 'text-slate-500'}`}>{l}</button>
          ))}
        </div>
      )}
      {['left', 'right'].some((sd) => ['text', 'image'].includes(L[sd])) && (
        <div className="mt-1 grid grid-cols-2 gap-2">
          {['left', 'right'].map((sd) => (['text', 'image'].includes(L[sd]) ? (
            <div key={sd} className="rounded-lg bg-white p-1.5 ring-1 ring-slate-200">
              <div className="mb-1 text-[11.5px] font-bold capitalize text-slate-500">{sd} box image</div>
              {sideImg(sd)?.url ? (
                <div className="flex items-center gap-1">
                  <img src={assetUrl(sideImg(sd).url)} className="h-8 flex-1 object-contain" alt="" />
                  <button className="text-red-600" title="Remove" onClick={() => setData({ [`${sd}Image`]: null })}><Trash2 size={13} /></button>
                </div>
              ) : <button className="btn-ghost w-full !px-1 !py-0.5 text-[12px]" onClick={() => setPicking(`${sd}Image`)}><ImagePlus size={12} />Add</button>}
            </div>
          ) : <div key={sd} />))}
        </div>
      )}
      <p className="mt-2 text-[11.5px] text-slate-400">More options: Headers tab → Customise.</p>
      {picking && <MediaPicker kind="other" onClose={() => setPicking(null)} onSelect={(md) => {
        const img = { id: md.id, url: md.url, original_url: md.original_url, width: md.width, height: md.height };
        if (picking === 'logo') setM({ logo: img, showLogo: true });
        else setData({ [picking]: img });
        setPicking(null);
      }} />}
    </div>
  );
}

const Row = ({ label, children }) => (
  <div className="mb-2.5"><label className="label !mb-1 !text-[11.5px] uppercase tracking-wide !text-slate-500">{label}</label>{children}</div>
);
const Section = ({ title, children }) => (
  <div className="border-b border-indigo-50 px-4 py-3.5"><div className="panel-title">{title}</div>{children}</div>
);
const IconBtn = ({ title, onClick, active, children, danger }) => (
  <button title={title} onClick={onClick} className={`rounded p-1.5 ${active ? 'bg-indigo-100 text-indigo-700 ring-1 ring-indigo-200' : danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-600 hover:bg-slate-100'}`}>{children}</button>
);

function Num({ value, onChange, step = 1, min, max, suffix, k }) {
  return (
    <div className="relative">
      <input type="number" className="input-sm pr-7" step={step} min={min} max={max}
        value={Number.isFinite(value) ? Math.round(value * 100) / 100 : ''}
        onChange={(e) => e.target.value !== '' && onChange(Number(e.target.value), k)} />
      {suffix && <span className="pointer-events-none absolute right-1.5 top-1 text-[11.5px] text-slate-400">{suffix}</span>}
    </div>
  );
}
function Color({ value, onChange, allowEmpty }) {
  return (
    <div className="flex items-center gap-1">
      <input type="color" className="h-7 w-9 shrink-0 rounded border border-slate-300" value={/^#[0-9a-f]{6}$/i.test(value || '') ? value : '#ffffff'} onChange={(e) => onChange(e.target.value)} />
      <input className="input-sm" value={value || ''} placeholder={allowEmpty ? 'none' : ''} onChange={(e) => onChange(e.target.value)} />
      {allowEmpty && value && <button className="text-[11.5px] text-slate-500 hover:text-red-600" onClick={() => onChange('')}>✕</button>}
    </div>
  );
}


// justified paragraph icon: full lines + a last line placed left / centre / right / full width
function justifyIcon(last) {
  const w = last === 'all' ? 14 : 7;
  const x = last === 'right' ? 15 - w : last === 'center' ? (16 - w) / 2 : 1;
  return function JustifyIcon({ size = 15 }) {
    return (
      <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <line x1="1" y1="3" x2="15" y2="3" /><line x1="1" y1="6.5" x2="15" y2="6.5" /><line x1="1" y1="10" x2="15" y2="10" />
        <line x1={x} y1="13.5" x2={x + w} y2="13.5" />
      </svg>
    );
  };
}
const TEXT_ALIGNS = [
  ['left', 'Align left', AlignLeft],
  ['center', 'Align centre', AlignCenter],
  ['right', 'Align right', AlignRight],
  ['justify', 'Justify – last line left', justifyIcon('left')],
  ['justify-center', 'Justify – last line centred', justifyIcon('center')],
  ['justify-right', 'Justify – last line right', justifyIcon('right')],
  ['justify-all', 'Justify all lines', justifyIcon('all')],
];

export default function PropertiesPanel() {
  const st = useEditor();
  const { pages, current, selected, updateElements, updatePage, setFrontPage } = st;
  const page = pages[current];
  const els = page ? page.elements.filter((e) => selected.includes(e.id)) : [];
  const el = els[0];
  const [picking, setPicking] = useState(false);
  const up = (patch, key) => updateElements(selected, patch, key);

  if (!page) return <aside className="w-[300px] shrink-0 border-l border-indigo-100 bg-white" />;

  if (!els.length) {
    return (
      <aside className="scroll-thin w-[300px] shrink-0 overflow-y-auto border-l border-indigo-100 bg-white">
        <div className="panel-head">Page properties</div>
        <Section title="Page">
          <Row label="Name (page list)"><input className="input-sm" value={page.name} onChange={(e) => updatePage(current, () => ({ name: e.target.value }), 'pname')} /></Row>
          {!page.is_front && (
            <Row label="Page name in header">
              <input className="input-sm" placeholder="e.g. बिहार, SPORTS, ರಾಜ್ಯ" value={page.section || ''} onChange={(e) => st.setPageSection(current, e.target.value, `sec${current}`)} />
              <div className="mt-1 flex flex-wrap gap-1">
                {['NEWS', 'STATE', 'NATIONAL', 'WORLD', 'BUSINESS', 'SPORTS', 'EDITORIAL', 'CITY'].map((x) => (
                  <button key={x} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100" onClick={() => st.setPageSection(current, x)}>{x}</button>
                ))}
              </div>
            </Row>
          )}
          <Row label="Background (solid or gradient)">
            <GradientPicker compact value={{ color: page.background?.color || '#ffffff', gradient: page.background?.gradient || null }} onChange={(v) => st.setBackground({ color: v.color || '#ffffff', gradient: v.gradient })} />
          </Row>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={page.is_front} onChange={() => setFrontPage(current)} />Front page</label>
          <p className="mt-2 text-[12.5px] text-slate-500">{page.elements.length} elements on this page.</p>
        </Section>
        <Section title="Tips">
          <ul className="list-disc space-y-1 pl-4 text-[12.5px] text-slate-500">
            <li>Click to select, Shift+click or drag a marquee to multi-select.</li>
            <li>Double-click a text frame to edit it.</li>
            <li>Drag with Alt to move without snapping. Hold Space to pan, Ctrl+wheel to zoom.</li>
            <li>Ctrl+C/V copy & paste (also between pages), Ctrl+D duplicate, Delete removes.</li>
            <li>Ctrl+[ / ] send backward / bring forward, Ctrl+L lock, arrows nudge (Shift ×10).</li>
          </ul>
        </Section>
      </aside>
    );
  }

  const multi = els.length > 1;
  const allLocked = els.every((e) => e.locked);
  const isText = !multi && el.type === 'text';
  const isImage = !multi && el.type === 'image';
  const isShape = !multi && el.type === 'shape';
  const isAd = !multi && el.type === 'ad';
  const hasArticle = els.some((e) => e.groupId);

  return (
    <aside className="scroll-thin w-[300px] shrink-0 overflow-y-auto border-l border-indigo-100 bg-white">
      <div className="panel-head flex items-center justify-between">
        {multi ? `${els.length} elements` : `${el.type === 'text' ? `Text · ${el.role || 'frame'}` : el.type === 'ad' ? 'Advertisement' : el.type === 'shape' ? `Shape · ${el.shape}` : 'Image'}`}
      </div>
      {page.is_front && els.some((e) => e.chrome && e.role !== 'pageNumber' && e.y < 320) && <MastheadTitleSection el={el} />}

      <Section title="Arrange">
        <div className="flex flex-wrap gap-0.5">
          <IconBtn title={allLocked ? 'Unlock (Ctrl+L)' : 'Lock (Ctrl+L)'} onClick={st.toggleLock} active={allLocked}>{allLocked ? <Lock size={15} /> : <Unlock size={15} />}</IconBtn>
          <IconBtn title="Hide / show" onClick={() => up({ visible: !(el.visible !== false) })}>{el.visible === false ? <EyeOff size={15} /> : <Eye size={15} />}</IconBtn>
          <IconBtn title="Duplicate (Ctrl+D)" onClick={st.duplicateSelected}><Copy size={15} /></IconBtn>
          <IconBtn title="Delete (Del)" onClick={st.deleteSelected} danger><Trash2 size={15} /></IconBtn>
          <span className="mx-1 w-px bg-slate-200" />
          <IconBtn title="Bring to front (Ctrl+Shift+])" onClick={() => st.reorderSelected('front')}><ArrowUpToLine size={15} /></IconBtn>
          <IconBtn title="Bring forward (Ctrl+])" onClick={() => st.reorderSelected('forward')}><ChevronUp size={15} /></IconBtn>
          <IconBtn title="Send backward (Ctrl+[)" onClick={() => st.reorderSelected('backward')}><ChevronDown size={15} /></IconBtn>
          <IconBtn title="Send to back (Ctrl+Shift+[)" onClick={() => st.reorderSelected('back')}><ArrowDownToLine size={15} /></IconBtn>
        </div>
        <div className="mt-1 flex flex-wrap gap-0.5">
          <IconBtn title={multi ? 'Align left edges' : 'Align to left margin'} onClick={() => st.align('left')}><AlignStartVertical size={15} /></IconBtn>
          <IconBtn title="Align horizontal centres" onClick={() => st.align('hcenter')}><AlignCenterVertical size={15} /></IconBtn>
          <IconBtn title="Align right edges" onClick={() => st.align('right')}><AlignEndVertical size={15} /></IconBtn>
          <IconBtn title="Align top edges" onClick={() => st.align('top')}><AlignStartHorizontal size={15} /></IconBtn>
          <IconBtn title="Align vertical centres" onClick={() => st.align('vcenter')}><AlignCenterHorizontal size={15} /></IconBtn>
          <IconBtn title="Align bottom edges" onClick={() => st.align('bottom')}><AlignEndHorizontal size={15} /></IconBtn>
          {multi && <IconBtn title="Distribute horizontally" onClick={() => st.distribute('h')}><AlignHorizontalSpaceAround size={15} /></IconBtn>}
          {multi && <IconBtn title="Distribute vertically" onClick={() => st.distribute('v')}><AlignVerticalSpaceAround size={15} /></IconBtn>}
        </div>
        {hasArticle && <button className="btn-secondary mt-2 w-full !py-1 text-xs" onClick={st.selectArticleGroup}><GroupIcon size={13} />Select whole article</button>}
        <Row label="Move selection to page">
          <select className="input-sm mt-1" value="" onChange={(e) => e.target.value !== '' && st.moveSelectionToPage(Number(e.target.value))}>
            <option value="">Choose page…</option>
            {pages.map((p, i) => i !== current && <option key={i} value={i}>{i + 1}. {p.name}</option>)}
          </select>
        </Row>
      </Section>

      {!multi && !el.chrome && ['image', 'ad', 'shape'].includes(el.type) && (
        <Section title="Text wrap">
          <label className="flex items-center gap-2 text-[13.5px]">
            <input type="checkbox" className="accent-indigo-600" checked={el.type === 'shape' ? el.wrap === true : el.wrap !== false}
              onChange={(e) => { up({ wrap: e.target.checked }); setTimeout(() => st.autoFitStories(), 0); }} />
            Text flows around this {el.type === 'shape' ? 'shape' : el.type === 'ad' ? 'ad' : 'picture'}
          </label>
          {(el.type === 'shape' ? el.wrap === true : el.wrap !== false) && (
            <Row label="Gap to text">
              <Num value={el.wrapOffset ?? 6} min={0} max={40} step={1} suffix="px" onChange={(v) => up({ wrapOffset: v }, 'wo')} />
            </Row>
          )}
          <p className="text-[11.5px] leading-snug text-slate-400">Move the {el.type === 'ad' ? 'ad' : 'picture'} anywhere in a story: left, right, top, bottom or centre. Text re-flows around it and continues into the next column; the last column grows if needed.</p>
        </Section>
      )}
      {isText && !el.chrome && (
        <Section title="Story & wrap">
          {el.threadId && <p className="mb-1.5 text-[12.5px] text-slate-600">Part of a story that flows through {page.elements.filter((x) => x.threadId === el.threadId).length} column(s). Editing changes the whole story.</p>}
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" className="accent-indigo-600" checked={!!el.ignoreWrap} onChange={(e) => up({ ignoreWrap: e.target.checked })} />
            Ignore text wrap (e.g. a title placed on top of a photo)
          </label>
        </Section>
      )}

      {!multi && (
        <Section title="Position & size (mm)">
          <div className="grid grid-cols-2 gap-2">
            <Row label="X"><Num value={toMm(el.x)} step={0.5} suffix="mm" onChange={(v) => up({ x: fromMm(v) }, 'x')} /></Row>
            <Row label="Y"><Num value={toMm(el.y)} step={0.5} suffix="mm" onChange={(v) => up({ y: fromMm(v) }, 'y')} /></Row>
            <Row label="Width"><Num value={toMm(el.width)} step={0.5} min={1} suffix="mm" onChange={(v) => up({ width: Math.max(2, fromMm(v)) }, 'w')} /></Row>
            <Row label="Height"><Num value={toMm(el.height)} step={0.5} min={0.5} suffix="mm" onChange={(v) => up({ height: Math.max(1, fromMm(v)) }, 'h')} /></Row>
            <Row label="Rotation"><Num value={el.rotation || 0} step={1} suffix="°" onChange={(v) => up({ rotation: v }, 'rot')} /></Row>
            <Row label="Opacity"><Num value={Math.round((el.opacity ?? 1) * 100)} min={0} max={100} suffix="%" onChange={(v) => up({ opacity: Math.max(0, Math.min(1, v / 100)) }, 'op')} /></Row>
          </div>
        </Section>
      )}

      {isText && (
        <Section title="Typography">
          <button className="btn-secondary mb-2 w-full !py-1 text-xs" onClick={() => st.setEditingText(el.id)}><Pencil size={13} />Edit text</button>
          <Row label="Font family">
            <select className="input-sm" value={el.fontFamily} onChange={(e) => up({ fontFamily: e.target.value })}>{FONT_FAMILIES.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select>
          </Row>
          <div className="grid grid-cols-2 gap-2">
            <Row label="Size"><Num value={el.fontSize} step={0.5} min={4} max={300} suffix="px" onChange={(v) => up({ fontSize: v }, 'fs')} /></Row>
            <Row label="Weight">
              <select className="input-sm" value={el.fontWeight} onChange={(e) => up({ fontWeight: e.target.value })}><option value="400">Regular</option><option value="700">Bold</option><option value="900">Black</option></select>
            </Row>
            <Row label="Line height"><Num value={el.lineHeight} step={0.02} min={0.7} max={3} onChange={(v) => up({ lineHeight: v }, 'lh')} /></Row>
            <Row label="Letter spacing"><Num value={el.letterSpacing || 0} step={0.1} suffix="px" onChange={(v) => up({ letterSpacing: v }, 'ls')} /></Row>
            <Row label="First-line indent"><Num value={el.indent || 0} step={1} min={0} suffix="px" onChange={(v) => up({ indent: v }, 'ind')} /></Row>
            <Row label="Paragraph space"><Num value={el.paraSpacing || 0} step={1} min={0} suffix="px" onChange={(v) => up({ paraSpacing: v }, 'ps')} /></Row>
          </div>
          <div className="mb-2 flex items-center gap-0.5">
            {TEXT_ALIGNS.map(([a, label, I]) => (
              <IconBtn key={a} title={label} active={(el.align || 'left') === a} onClick={() => up({ align: a })}><I size={15} /></IconBtn>
            ))}
          </div>
          <div className="mb-2 flex items-center gap-0.5">
            <IconBtn title="Italic" active={el.italic} onClick={() => up({ italic: !el.italic })}><i className="px-1 font-serif text-sm">I</i></IconBtn>
            <select className="input-sm ml-auto w-20" title="Vertical alignment" value={el.verticalAlign || 'top'} onChange={(e) => up({ verticalAlign: e.target.value })}><option value="top">Top</option><option value="middle">Middle</option><option value="bottom">Bottom</option></select>
          </div>
          <Row label="Text colour"><Color value={el.color} onChange={(v) => up({ color: v }, 'color')} /></Row>
        </Section>
      )}

      {isImage && (
        <Section title="Image, crop & position">
          {el.src && <img src={assetUrl(el.src)} alt="" className="mb-2 h-24 w-full rounded object-cover" />}
          <button className="btn-secondary mb-2 w-full !py-1 text-xs" onClick={() => setPicking(true)}><ImagePlus size={13} />Replace image</button>
          <Row label="Fit">
            <select className="input-sm" value={el.fit} onChange={(e) => up({ fit: e.target.value })}><option value="cover">Fill frame (crop)</option><option value="contain">Fit inside frame</option></select>
          </Row>
          <Row label={`Crop zoom ${Math.round((el.crop?.scale || 1) * 100)}%`}>
            <input type="range" className="w-full" min={1} max={4} step={0.01} value={el.crop?.scale || 1} disabled={el.fit === 'contain'} onChange={(e) => up({ crop: { ...el.crop, scale: Number(e.target.value) } }, 'cs')} />
          </Row>
          <Row label="Horizontal position">
            <input type="range" className="w-full" min={0} max={1} step={0.01} value={el.crop?.offsetX ?? 0.5} disabled={el.fit === 'contain'} onChange={(e) => up({ crop: { ...el.crop, offsetX: Number(e.target.value) } }, 'cx')} />
          </Row>
          <Row label="Vertical position">
            <input type="range" className="w-full" min={0} max={1} step={0.01} value={el.crop?.offsetY ?? 0.5} disabled={el.fit === 'contain'} onChange={(e) => up({ crop: { ...el.crop, offsetY: Number(e.target.value) } }, 'cy')} />
          </Row>
          <div className="flex gap-2">
            <button className="btn-ghost flex-1 !py-1 text-xs" onClick={() => up({ crop: { scale: 1, offsetX: 0.5, offsetY: 0.5 } })}>Reset crop</button>
            <button className="btn-ghost flex-1 !py-1 text-xs" onClick={() => up({ height: el.width * ((el.naturalHeight || 1) / (el.naturalWidth || 1)), crop: { scale: 1, offsetX: 0.5, offsetY: 0.5 } })}>Original ratio</button>
          </div>
          <Row label="Corner radius"><Num value={el.cornerRadius || 0} min={0} suffix="px" onChange={(v) => up({ cornerRadius: v }, 'cr')} /></Row>
          <p className="text-[11.5px] text-slate-400">Source {el.naturalWidth}×{el.naturalHeight}px · prints at {Math.round(Math.min(el.naturalWidth / (el.width / 96), el.naturalHeight / (el.height / 96)))} DPI at this size</p>
          {picking && <MediaPicker onClose={() => setPicking(false)} onSelect={(m) => { up({ src: m.url, printSrc: m.original_url, mediaId: m.id, naturalWidth: m.width, naturalHeight: m.height, crop: { scale: 1, offsetX: 0.5, offsetY: 0.5 } }); setPicking(false); }} />}
        </Section>
      )}

      {isShape && (
        <Section title="Shape">
          {!['hline', 'vline', 'thickRule', 'doubleRule'].includes(el.shape) && (
            <Row label="Fill">
              <GradientPicker allowNone value={{ color: el.fill || '', gradient: el.gradient || null }} onChange={(v, k) => up({ fill: v.color, gradient: v.gradient }, `fill${k || ''}`)} />
            </Row>
          )}
          <Row label="Stroke"><Color value={el.stroke} onChange={(v) => up({ stroke: v }, 'stroke')} /></Row>
          <div className="grid grid-cols-2 gap-2">
            <Row label="Stroke width"><Num value={el.strokeWidth || 0} step={0.25} min={0} suffix="px" onChange={(v) => up({ strokeWidth: v }, 'sw')} /></Row>
            {['rect', 'roundRect', 'box'].includes(el.shape) && <Row label="Corner radius"><Num value={el.cornerRadius || 0} min={0} suffix="px" onChange={(v) => up({ cornerRadius: v }, 'cr')} /></Row>}
          </div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!el.dash} onChange={(e) => up({ dash: e.target.checked })} />Dashed</label>
        </Section>
      )}

      {isAd && (
        <Section title="Advertisement design">
          {el.src ? <p className="mb-2 text-xs text-slate-500">Image advertisement. Edit the ad in the Advertisements panel to change its artwork.</p> : (
            <>
              <Row label="Title"><input className="input-sm" value={el.design?.title || ''} onChange={(e) => up({ design: { ...el.design, title: e.target.value } }, 'adt')} /></Row>
              <Row label="Body"><textarea className="input-sm" rows={3} value={el.design?.body || ''} onChange={(e) => up({ design: { ...el.design, body: e.target.value } }, 'adb')} /></Row>
              <Row label="Contact"><input className="input-sm" value={el.design?.contact || ''} onChange={(e) => up({ design: { ...el.design, contact: e.target.value } }, 'adc')} /></Row>
              <Row label="Background">
                <GradientPicker compact value={{ color: el.design?.background || '#ffffff', gradient: el.design?.gradient || null }} onChange={(v, k) => up({ design: { ...el.design, background: v.color, gradient: v.gradient } }, `adbg${k || ''}`)} />
              </Row>
              <Row label="Title colour"><Color value={el.design?.accent} onChange={(v) => up({ design: { ...el.design, accent: v } }, 'ada')} /></Row>
              <Row label="Text colour"><Color value={el.design?.textColor} onChange={(v) => up({ design: { ...el.design, textColor: v } }, 'adtc')} /></Row>
            </>
          )}
        </Section>
      )}

      {!multi && el.type !== 'shape' && (
        <Section title="Box: background, border & padding">
          {el.type !== 'ad' && (
            <Row label="Background">
              <GradientPicker allowNone compact value={{ color: el.background || '', gradient: el.gradient || null }} onChange={(v, k) => up({ background: v.color, gradient: v.gradient }, `bg${k || ''}`)} />
            </Row>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Row label="Border width"><Num value={el.border?.width || 0} step={0.25} min={0} suffix="px" onChange={(v) => up({ border: { ...(el.border || {}), width: v } }, 'bw')} /></Row>
            {el.type !== 'ad' && <Row label="Padding"><Num value={el.padding || 0} min={0} suffix="px" onChange={(v) => up({ padding: v }, 'pad')} /></Row>}
          </div>
          <Row label="Border colour"><Color value={el.border?.color || '#111111'} onChange={(v) => up({ border: { ...(el.border || { width: 1 }), color: v } }, 'bc')} /></Row>
        </Section>
      )}
    </aside>
  );
}
