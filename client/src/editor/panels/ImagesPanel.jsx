import { useRef, useState } from 'react';
import { Upload, Trash2, Search, FolderUp } from 'lucide-react';
import { useEditor } from '../../stores/editor';
import { api, errorMessage, assetUrl } from '../../api/client';
import { toast, confirmDialog } from '../../stores/ui';
import { insertImage, dragPayload } from '../dropActions';
import Spinner from '../../components/Spinner';
import UploadProgress from '../../components/UploadProgress';
import { uploadMany, uploadSummary } from '../../lib/uploads';

export async function uploadFiles(files, kind = 'photo') {
  const fd = new FormData();
  for (const f of files) fd.append('files', f);
  fd.append('kind', kind);
  const { data } = await api.post('/media', fd);
  return data;
}

export default function ImagesPanel() {
  const { media, refresh } = useEditor();
  const input = useRef(null);
  const folder = useRef(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [q, setQ] = useState('');
  const onFiles = async (files) => {
    if (!files?.length || busy) return;
    setBusy(true);
    try {
      const res = await uploadMany(files, { onProgress: setProgress });
      await refresh('media');
      if (!res.uploaded.length) toast.error(uploadSummary(res));
      else if (res.failed.length || res.skipped.length) toast.warn(uploadSummary(res));
      else toast.success(uploadSummary(res));
    } catch (e) { toast.error(errorMessage(e)); } finally {
      setBusy(false); setProgress(null);
      if (input.current) input.current.value = '';
      if (folder.current) folder.current.value = '';
    }
  };
  const remove = async (m) => {
    if (!(await confirmDialog({ title: 'Delete image?', message: `${m.original_name} will be removed from the media library. Articles using it lose their photo.`, confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/media/${m.id}`); refresh('media'); } catch (e) { toast.error(errorMessage(e)); }
  };
  const list = media.filter((m) => !q || m.original_name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
      onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); onFiles(e.dataTransfer.files); } }}
    >
      <input ref={input} type="file" multiple accept="image/*" className="hidden" onChange={(e) => onFiles(e.target.files)} />
      <input ref={folder} type="file" multiple webkitdirectory="" directory="" className="hidden" onChange={(e) => onFiles(e.target.files)} />
      <div className="mb-2 grid grid-cols-2 gap-2">
        <button className="btn-primary" onClick={() => input.current.click()} disabled={busy}>{busy ? <Spinner size={15} /> : <Upload size={15} />}Images</button>
        <button className="btn-secondary" onClick={() => folder.current.click()} disabled={busy}><FolderUp size={15} />Folder</button>
      </div>
      {progress && <div className="mb-2"><UploadProgress progress={progress} /></div>}
      <p className="mb-2 text-[12.5px] text-slate-500">Select many files at once (Ctrl / Shift + click), a whole folder, or drop files here. JPG, PNG, WebP, TIFF – originals are kept for 300 DPI print.</p>
      <div className="relative mb-3"><Search size={14} className="absolute left-2 top-2 text-slate-400" /><input className="input pl-7" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-2">
        {list.map((m) => (
          <div key={m.id} className="group relative overflow-hidden rounded-md border border-slate-200">
            <img src={assetUrl(m.thumb_url)} alt={m.original_name} draggable onDragStart={dragPayload('image', m.id)} onClick={() => insertImage(m)}
              className="h-24 w-full cursor-pointer object-cover" title="Click to insert or drag onto the page" />
            <div className="truncate px-1 py-0.5 text-[11.5px] text-slate-500">{m.width}×{m.height}</div>
            <button className="absolute right-1 top-1 hidden rounded bg-white/90 p-1 text-red-600 group-hover:block" onClick={() => remove(m)}><Trash2 size={12} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
