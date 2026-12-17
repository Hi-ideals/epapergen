import { useMemo, useState } from 'react';
import { Wand2, Save, Trash2, FileInput, Search } from 'lucide-react';
import { useEditor } from '../../stores/editor';
import { api, errorMessage } from '../../api/client';
import { toast, confirmDialog } from '../../stores/ui';
import SaveTemplateDialog from '../dialogs/SaveTemplateDialog';

const ROLE_COLORS = {
  lead: '#fca5a5', photo: '#86efac', ad: '#fde047', fullAd: '#fde047', classified: '#fde047',
  briefs: '#93c5fd', nib: '#93c5fd', box: '#f9a8d4',
};

/** Coloured schematic of a template (lead pink, stories orange/grey, photo green, ads yellow, briefs blue). */
export function TemplateThumb({ t, width = 112 }) {
  const c = t.config || {};
  const W = 60;
  const H = 80;
  const top = c.front ? 9 : 5;
  const inner = { x: 3, y: top + 1.5, w: W - 6, h: H - top - 4 };
  const cols = c.columns || 6;
  const snap = (f) => Math.round(f * cols) / cols;
  let blocks = [];
  if (c.slots?.length) {
    let storyIdx = 0;
    blocks = c.slots.map((s) => {
      let fill = ROLE_COLORS[s.role];
      if (!fill) { fill = storyIdx < 2 ? '#fdba74' : '#cbd5e1'; storyIdx++; }
      return { x: snap(s.x0), x1: snap(s.x1), y: s.y0, y1: s.y1, fill };
    });
  } else if (c.mode === 'gallery') {
    for (let i = 0; i < 6; i++) blocks.push({ x: (i % 2) / 2, x1: (i % 2) / 2 + 0.5, y: Math.floor(i / 2) / 3, y1: Math.floor(i / 2) / 3 + 1 / 3, fill: '#86efac' });
  } else if (c.mode === 'ads') {
    blocks = [{ x: 0, x1: 1, y: 0, y1: 0.5, fill: '#fde047' }, { x: 0, x1: 0.5, y: 0.5, y1: 1, fill: '#fde047' }, { x: 0.5, x1: 1, y: 0.5, y1: 1, fill: '#fde047' }];
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={width} height={(width * H) / W} className="block rounded-sm bg-white shadow-sm ring-1 ring-slate-300" style={{ background: c.style?.background || '#fff' }}>
      <rect x="2" y="2" width={W - 4} height={top - 1} fill={c.front ? '#6b7280' : '#9ca3af'} rx="0.6" />
      {blocks.map((b, i) => (
        <rect key={i} x={inner.x + b.x * inner.w + 0.6} y={inner.y + b.y * inner.h + 0.6}
          width={Math.max(0.5, (b.x1 - b.x) * inner.w - 1.2)} height={Math.max(0.5, (b.y1 - b.y) * inner.h - 1.2)} fill={b.fill} rx="0.4" />
      ))}
    </svg>
  );
}

const GROUPS = [
  ['front', 'Front pages'],
  ['inner', 'Inner pages'],
  ['special', 'Special pages'],
];

export default function TemplatesPanel({ onGenerate }) {
  const { templates, refresh, pages, current, applyTemplateToPage } = useEditor();
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null);
  const [q, setQ] = useState('');
  const sel = templates.find((t) => t.id === selected);

  const filtered = useMemo(() => templates.filter((t) => !q || `${t.name} ${t.description}`.toLowerCase().includes(q.toLowerCase())), [templates, q]);

  const remove = async (t) => {
    if (!(await confirmDialog({ title: 'Delete template?', message: `“${t.name}” will be deleted.`, confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/templates/${t.id}`); setSelected(null); refresh('templates'); } catch (e) { toast.error(errorMessage(e)); }
  };

  const applyHere = async () => {
    const page = pages[current];
    const hasContent = page.elements.some((e) => !e.chrome);
    if (hasContent && !(await confirmDialog({ title: `Apply “${sel.name}” to this page?`, message: `The content of “${page.name}” is replaced. Stories already on other pages stay where they are. You can undo with Ctrl+Z.`, confirmText: 'Apply to page' }))) return;
    const r = applyTemplateToPage(sel);
    toast.success(`“${sel.name}” applied to page ${current + 1}: ${r.articlesPlaced} stories${r.adsPlaced ? `, ${r.adsPlaced} ads` : ''}.`);
    if (r.warnings?.length) toast.warn(r.warnings.join('\n'));
  };

  const Card = ({ t }) => (
    <button onClick={() => setSelected(t.id === selected ? null : t.id)}
      className={`flex flex-col items-center rounded-xl p-2 text-center transition ${t.id === selected ? 'bg-indigo-50 ring-2 ring-indigo-500' : 'bg-white ring-1 ring-slate-200 hover:ring-indigo-300 hover:shadow-md'}`}>
      <TemplateThumb t={t} />
      <span className="mt-1.5 text-[11.5px] font-medium leading-tight text-slate-600">{t.name}</span>
    </button>
  );

  const mine = filtered.filter((t) => !t.is_system);
  return (
    <div className="pb-40">
      <button className="btn-secondary mb-3 w-full" onClick={() => setSaving(true)}><Save size={14} />Save current page as template</button>
      <div className="relative mb-3"><Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" /><input className="input pl-8" placeholder={`Search ${templates.length} templates`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
        {[['#fca5a5', 'Lead'], ['#fdba74', 'Top story'], ['#cbd5e1', 'Story'], ['#86efac', 'Photo'], ['#93c5fd', 'Briefs'], ['#f9a8d4', 'Box'], ['#fde047', 'Ad']].map(([c, l]) => (
          <span key={l} className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}</span>
        ))}
      </div>
      {GROUPS.map(([key, title]) => {
        const list = filtered.filter((t) => t.is_system && (t.category === key || (key === 'inner' && !['front', 'special'].includes(t.category))));
        if (!list.length) return null;
        return (
          <section key={key} className="mb-4">
            <div className="panel-title">{title} ({list.length})</div>
            <div className="grid grid-cols-2 gap-2.5">{list.map((t) => <Card key={t.id} t={t} />)}</div>
          </section>
        );
      })}
      <section className="mb-4">
        <div className="panel-title">My templates ({mine.length})</div>
        {mine.length ? <div className="grid grid-cols-2 gap-2.5">{mine.map((t) => <Card key={t.id} t={t} />)}</div>
          : <p className="text-[12.5px] text-slate-400">Arrange a page, then “Save current page as template”.</p>}
      </section>

      {sel && (
        <div className="fixed bottom-0 left-[76px] z-20 w-[310px] border-t border-indigo-200 bg-white/95 p-3 shadow-[0_-8px_24px_rgba(49,46,129,0.15)] backdrop-blur">
          <div className="flex gap-2.5">
            <TemplateThumb t={sel} width={52} />
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold leading-tight text-slate-800">{sel.name}</div>
              <div className="mt-0.5 line-clamp-3 text-[12px] leading-snug text-slate-500">{sel.description}</div>
            </div>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button className="btn-primary !px-2 !py-1.5 text-[13px]" onClick={applyHere} title={`Lay out only page ${current + 1}`}><FileInput size={14} />This page</button>
            <button className="btn-secondary !px-2 !py-1.5 text-[13px]" onClick={() => onGenerate({ mode: 'template', templateId: sel.id })} title="Generate the whole edition starting with this template"><Wand2 size={14} />Whole edition</button>
          </div>
          {!sel.is_system && <button className="btn-ghost mt-1 w-full !py-1 text-[12.5px] text-red-600" onClick={() => remove(sel)}><Trash2 size={13} />Delete template</button>}
        </div>
      )}
      {saving && <SaveTemplateDialog onClose={() => setSaving(false)} />}
    </div>
  );
}
