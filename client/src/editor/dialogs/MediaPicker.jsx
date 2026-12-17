import { useMemo, useRef, useState } from 'react';
import { Upload, FolderUp, Search, Check } from 'lucide-react';
import Modal from '../../components/Modal';
import UploadProgress from '../../components/UploadProgress';
import { useEditor } from '../../stores/editor';
import { assetUrl } from '../../api/client';
import { toast } from '../../stores/ui';
import { uploadMany, uploadSummary } from '../../lib/uploads';

/**
 * Media library picker. Upload many files or a whole folder at once (also by drag & drop),
 * then click an image to use it (or tick several when `multiple`).
 */
export default function MediaPicker({ onSelect, onClose, kind = 'photo', multiple = false }) {
  const { media, refresh } = useEditor();
  const fileInput = useRef(null);
  const folderInput = useRef(null);
  const [progress, setProgress] = useState(null);
  const [picked, setPicked] = useState([]);
  const [fresh, setFresh] = useState([]);
  const [q, setQ] = useState('');
  const [over, setOver] = useState(false);

  const upload = async (files) => {
    if (!files?.length || progress) return;
    const res = await uploadMany(files, { kind, onProgress: setProgress });
    setProgress(null);
    if (fileInput.current) fileInput.current.value = '';
    if (folderInput.current) folderInput.current.value = '';
    await refresh('media');
    const ids = res.uploaded.map((u) => u.id);
    setFresh((f) => [...ids, ...f]);
    if (!res.uploaded.length) return toast.error(uploadSummary(res));
    if (res.failed.length || res.skipped.length) toast.warn(uploadSummary(res));
    else toast.success(uploadSummary(res));
    if (multiple) setPicked((p) => [...p, ...ids]);
    else if (res.uploaded.length === 1) onSelect(res.uploaded[0]);
    else toast.info('Click one of the new images (marked NEW) to use it.');
  };

  const list = useMemo(() => {
    const l = media.filter((m) => !q || m.original_name.toLowerCase().includes(q.toLowerCase()));
    // newly uploaded first
    return [...l.filter((m) => fresh.includes(m.id)), ...l.filter((m) => !fresh.includes(m.id))];
  }, [media, q, fresh]);

  const toggle = (m) => {
    if (!multiple) return onSelect(m);
    setPicked((p) => (p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]));
  };

  return (
    <Modal title="Choose image" onClose={onClose} width="max-w-5xl"
      footer={multiple ? <>
        <span className="mr-auto self-center text-[13px] text-slate-500">{picked.length} selected</span>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" disabled={!picked.length} onClick={() => onSelect(media.filter((m) => picked.includes(m.id)))}>Add {picked.length} image(s)</button>
      </> : null}>
      <div
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); } }}
        className={`relative rounded-xl transition ${over ? 'bg-indigo-50 ring-2 ring-dashed ring-indigo-400' : ''}`}
      >
        <input ref={fileInput} type="file" multiple accept="image/*" className="hidden" onChange={(e) => upload(e.target.files)} />
        <input ref={folderInput} type="file" multiple webkitdirectory="" directory="" className="hidden" onChange={(e) => upload(e.target.files)} />
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button className="btn-primary" onClick={() => fileInput.current.click()} disabled={!!progress}><Upload size={16} />Upload images</button>
          <button className="btn-secondary" onClick={() => folderInput.current.click()} disabled={!!progress}><FolderUp size={16} />Upload folder</button>
          <span className="text-[12.5px] text-slate-500">Select many files with Ctrl / Shift + click, choose a whole folder, or drag files here.</span>
          <div className="relative ml-auto w-60"><Search size={14} className="absolute left-2.5 top-2.5 text-slate-400" /><input className="input pl-8" placeholder={`Search ${media.length} images`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        {progress && <div className="mb-4"><UploadProgress progress={progress} /></div>}
        <div className="grid grid-cols-4 gap-3 md:grid-cols-6">
          {list.map((m) => {
            const isPicked = picked.includes(m.id);
            return (
              <button key={m.id} onClick={() => toggle(m)} className={`relative overflow-hidden rounded-lg border-2 text-left transition ${isPicked ? 'border-indigo-600 shadow-md' : 'border-transparent hover:border-indigo-300'}`}>
                <img src={assetUrl(m.thumb_url)} className="h-24 w-full object-cover" alt={m.original_name} />
                {fresh.includes(m.id) && <span className="absolute left-1 top-1 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white shadow">NEW</span>}
                {isPicked && <span className="absolute right-1 top-1 rounded-full bg-indigo-600 p-0.5 text-white shadow"><Check size={12} /></span>}
                <div className="truncate px-1 pt-0.5 text-[11.5px] text-slate-600">{m.original_name}</div>
                <div className="px-1 pb-0.5 text-[10.5px] text-slate-400">{m.width}×{m.height}</div>
              </button>
            );
          })}
        </div>
        {!media.length && <p className="py-10 text-center text-sm text-slate-500">No images yet. Upload images or a folder.</p>}
        {over && <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-xl bg-indigo-600/10 text-lg font-bold text-indigo-700">Drop images to upload</div>}
      </div>
    </Modal>
  );
}
