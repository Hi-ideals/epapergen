import { useState } from 'react';
import { Plus, Pencil, Trash2, LayoutPanelTop } from 'lucide-react';
import { useEditor } from '../../stores/editor';
import { api, errorMessage, assetUrl } from '../../api/client';
import { toast, confirmDialog } from '../../stores/ui';
import { insertAd, dragPayload } from '../dropActions';
import AdEditor, { AD_SIZES } from '../dialogs/AdEditor';

export default function AdsPanel() {
  const { ads, refresh } = useEditor();
  const [editing, setEditing] = useState(null);
  const remove = async (a) => {
    if (!(await confirmDialog({ title: 'Delete advertisement?', message: `“${a.name}” will be deleted.`, confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/advertisements/${a.id}`); refresh('ads'); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <div>
      <button className="btn-primary mb-3 w-full" onClick={() => setEditing({})}><Plus size={15} />New advertisement</button>
      <p className="mb-3 text-[12.5px] text-slate-500">Auto Generate reserves ad space first (targeted page or next free page) so news never overlaps ads. Drag an ad to place it manually.</p>
      <div className="space-y-2">
        {ads.map((a) => (
          <div key={a.id} draggable onDragStart={dragPayload('ad', a.id)} className={`cursor-grab overflow-hidden rounded-lg border bg-white hover:border-blue-400 ${a.status === 'inactive' ? 'opacity-50' : 'border-slate-200'}`}>
            <div className="flex gap-2 p-2">
              {a.image_url
                ? <img src={assetUrl(a.image_url)} className="h-12 w-16 shrink-0 rounded object-cover" alt="" draggable={false} />
                : <div className="flex h-12 w-16 shrink-0 items-center justify-center rounded px-1 text-center text-[11.5px] font-bold leading-tight" style={{ background: a.design.background, color: a.design.accent }}>{a.design.title}</div>}
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14px] font-semibold text-slate-800">{a.name}</div>
                <div className="text-[11.5px] text-slate-500">{AD_SIZES[a.size_type]}{a.target_page ? ` · page ${a.target_page}` : ' · auto page'}{a.status === 'inactive' ? ' · inactive' : ''}</div>
                {a.client_name && <div className="truncate text-[11.5px] text-slate-400">{a.client_name}</div>}
              </div>
            </div>
            <div className="flex border-t border-slate-100 text-[12.5px]">
              <button className="flex flex-1 items-center justify-center gap-1 py-1.5 text-blue-600 hover:bg-blue-50" onClick={() => insertAd(a)}><LayoutPanelTop size={12} />Place</button>
              <button className="flex flex-1 items-center justify-center gap-1 py-1.5 hover:bg-slate-50" onClick={() => setEditing(a)}><Pencil size={12} />Edit</button>
              <button className="px-3 text-red-600 hover:bg-red-50" onClick={() => remove(a)}><Trash2 size={12} /></button>
            </div>
          </div>
        ))}
        {!ads.length && <div className="rounded-md border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">No advertisements yet.</div>}
      </div>
      {editing && <AdEditor ad={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
