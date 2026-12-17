import { useState } from 'react';
import { Plus, GripVertical } from 'lucide-react';
import { useEditor } from '../../stores/editor';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';
import { insertHeadline, dragPayload } from '../dropActions';

export const PRIORITY_LABELS = { 1: 'Lead', 2: 'High', 3: 'Normal', 4: 'Low', 5: 'Brief' };
export const PRIORITY_COLORS = { 1: 'bg-red-600', 2: 'bg-orange-500', 3: 'bg-blue-500', 4: 'bg-slate-500', 5: 'bg-slate-400' };

export default function HeadlinesPanel() {
  const { articles, categories, projectId, refresh } = useEditor();
  const [form, setForm] = useState({ headline: '', category_id: '', priority: 3 });
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    e.preventDefault();
    if (!form.headline.trim()) return;
    setBusy(true);
    try {
      await api.post('/articles', { headline: form.headline, category_id: form.category_id ? Number(form.category_id) : null, priority: Number(form.priority), project_id: projectId, content_html: '' });
      setForm({ ...form, headline: '' });
      await refresh('articles');
      toast.success('Headline added. Add the story text in Article Content.');
    } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  const setPriority = async (a, priority) => {
    try {
      await api.put(`/articles/${a.id}`, { ...a, priority, additional_images: a.additional_images.map((i) => ({ media_id: i.media_id, caption: i.caption, credit: i.credit })) });
      refresh('articles');
    } catch (err) { toast.error(errorMessage(err)); }
  };
  const sorted = [...articles].sort((a, b) => a.priority - b.priority || a.sort_order - b.sort_order);
  return (
    <div>
      <form onSubmit={add} className="mb-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
        <textarea className="input" rows={2} placeholder="Type a headline (English / ಕನ್ನಡ / हिन्दी)…" value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} />
        <div className="flex gap-2">
          <select className="input-sm" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}>
            <option value="">Category…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="input-sm w-28" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k}>{k} · {v}</option>)}
          </select>
        </div>
        <button className="btn-primary w-full" disabled={busy}><Plus size={15} />Add headline</button>
      </form>
      <div className="panel-title">Headlines by priority ({articles.length})</div>
      <p className="mb-2 text-[12.5px] text-slate-500">Drag onto the page to place a headline, or set priority to control the automatic layout.</p>
      <div className="space-y-1.5">
        {sorted.map((a) => (
          <div key={a.id} draggable onDragStart={dragPayload('headline', a.id)} className="group flex cursor-grab items-start gap-1.5 rounded-md border border-slate-200 p-2 hover:border-blue-400">
            <GripVertical size={14} className="mt-0.5 shrink-0 text-slate-300" />
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold leading-snug text-slate-800">{a.headline}</div>
              <div className="mt-1 flex items-center gap-1.5">
                <select title="Priority" className={`rounded px-1 py-0.5 text-[11.5px] font-bold text-white ${PRIORITY_COLORS[a.priority]}`} value={a.priority} onChange={(e) => setPriority(a, Number(e.target.value))}>
                  {Object.entries(PRIORITY_LABELS).map(([k, v]) => <option key={k} value={k} className="text-slate-900">{k} {v}</option>)}
                </select>
                {a.category_name && <span className="text-[11.5px] font-semibold uppercase" style={{ color: a.category_color }}>{a.category_name}</span>}
                <button className="ml-auto hidden text-[12.5px] text-blue-600 hover:underline group-hover:block" onClick={() => insertHeadline(a)}>Insert</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
