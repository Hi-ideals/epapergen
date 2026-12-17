import { useState } from 'react';
import { Plus, Pencil, Copy, Trash2, LayoutPanelTop, Search } from 'lucide-react';
import { useEditor } from '../../stores/editor';
import { api, errorMessage, assetUrl } from '../../api/client';
import { toast, confirmDialog } from '../../stores/ui';
import { insertArticle, dragPayload } from '../dropActions';
import ArticleEditor from '../dialogs/ArticleEditor';
import { PRIORITY_LABELS, PRIORITY_COLORS } from './HeadlinesPanel';
import { htmlToParagraphs, paragraphsWordCount } from '@shared/richText.js';
import { computeGeometry } from '@shared/pageSizes.js';

export default function ArticlesPanel() {
  const { articles, refresh, placeSpan, setPlaceSpan, settings } = useEditor();
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const cols = computeGeometry(settings).cols;
  const remove = async (a) => {
    if (!(await confirmDialog({ title: 'Delete article?', message: `“${a.headline}” will be deleted. Elements already placed on pages stay until you remove them.`, confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/articles/${a.id}`); refresh('articles'); toast.success('Article deleted'); } catch (e) { toast.error(errorMessage(e)); }
  };
  const duplicate = async (a) => {
    try { await api.post(`/articles/${a.id}/duplicate`); refresh('articles'); } catch (e) { toast.error(errorMessage(e)); }
  };
  const list = articles.filter((a) => !q || `${a.headline} ${a.author_name} ${a.category_name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <button className="btn-primary mb-3 w-full" onClick={() => setEditing({})}><Plus size={15} />New article</button>
      <div className="mb-3 flex items-center gap-2 rounded-md bg-slate-50 p-2 text-xs">
        <LayoutPanelTop size={14} className="text-slate-500" />
        <span className="text-slate-600">Place across</span>
        <select className="input-sm w-16" value={placeSpan} onChange={(e) => setPlaceSpan(Number(e.target.value))}>
          {Array.from({ length: cols }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
        <span className="text-slate-600">column(s)</span>
      </div>
      <div className="relative mb-3"><Search size={14} className="absolute left-2 top-2 text-slate-400" /><input className="input pl-7" placeholder="Search articles" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <p className="mb-2 text-[12.5px] text-slate-500">Drag an article onto the page: headline, photo, caption and body are measured and flowed into balanced columns.</p>
      <div className="space-y-2">
        {list.map((a) => {
          const words = paragraphsWordCount(htmlToParagraphs(a.content_html || a.short_description));
          return (
            <div key={a.id} draggable onDragStart={dragPayload('article', a.id)} className="group cursor-grab overflow-hidden rounded-lg border border-slate-200 bg-white hover:border-blue-400 hover:shadow-sm">
              <div className="flex gap-2 p-2">
                {a.featured_image ? <img src={assetUrl(a.featured_image.thumb_url)} alt="" className="h-14 w-16 shrink-0 rounded object-cover" draggable={false} /> : <div className="flex h-14 w-16 shrink-0 items-center justify-center rounded bg-slate-100 text-[11.5px] text-slate-400">No photo</div>}
                <div className="min-w-0 flex-1">
                  <div className="line-clamp-2 text-[14px] font-semibold leading-snug text-slate-800">{a.headline}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-500">
                    <span className={`rounded px-1 font-bold text-white ${PRIORITY_COLORS[a.priority]}`}>{PRIORITY_LABELS[a.priority]}</span>
                    {a.category_name && <span className="font-semibold uppercase" style={{ color: a.category_color }}>{a.category_name}</span>}
                    <span>{words} words</span>
                  </div>
                </div>
              </div>
              <div className="flex border-t border-slate-100 text-[12.5px]">
                <button className="flex flex-1 items-center justify-center gap-1 py-1.5 text-blue-600 hover:bg-blue-50" onClick={() => insertArticle(a)}><LayoutPanelTop size={12} />Place</button>
                <button className="flex flex-1 items-center justify-center gap-1 py-1.5 hover:bg-slate-50" onClick={() => setEditing(a)}><Pencil size={12} />Edit</button>
                <button className="px-2 hover:bg-slate-50" title="Duplicate" onClick={() => duplicate(a)}><Copy size={12} /></button>
                <button className="px-2 text-red-600 hover:bg-red-50" title="Delete" onClick={() => remove(a)}><Trash2 size={12} /></button>
              </div>
            </div>
          );
        })}
        {!list.length && <div className="rounded-md border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">No articles yet.</div>}
      </div>
      {editing && <ArticleEditor article={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
