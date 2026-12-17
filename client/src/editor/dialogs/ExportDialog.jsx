import { useState } from 'react';
import { FileDown } from 'lucide-react';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import { useEditor } from '../../stores/editor';
import { api, errorMessage, downloadFile } from '../../api/client';
import { toast } from '../../stores/ui';

export async function runExport({ format, pageIds, includeBleed = false, cropMarks = false, dpi = 300 }) {
  const st = useEditor.getState();
  if (st.dirty || st.pages.some((p) => !p.id)) {
    const ok = await st.save({ silent: true });
    if (!ok) throw new Error('Could not save the design before exporting');
  }
  const ids = pageIds?.map((i) => useEditor.getState().pages[i]?.id).filter(Boolean);
  const { data } = await api.post(`/projects/${st.projectId}/exports`, { format, page_ids: ids?.length ? ids : null, include_bleed: includeBleed, crop_marks: cropMarks, dpi });
  await downloadFile(data.download_url, `${st.projectName}.${format}`);
  return data;
}

export default function ExportDialog({ onClose }) {
  const { pages, current } = useEditor();
  const [scope, setScope] = useState('all');
  const [sel, setSel] = useState([current]);
  const [includeBleed, setBleed] = useState(false);
  const [cropMarks, setCrop] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const pageIds = scope === 'all' ? null : scope === 'current' ? [current] : sel;
      const r = await runExport({ format: 'pdf', pageIds, includeBleed, cropMarks });
      toast.success(`PDF exported (${(r.file_size / 1024 / 1024).toFixed(2)} MB)`);
      onClose();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Modal title="Export print-ready PDF" onClose={onClose} width="max-w-lg"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={go} disabled={busy || (scope === 'pick' && !sel.length)}>{busy ? <Spinner size={15} /> : <FileDown size={15} />}Export PDF</button></>}>
      <div className="space-y-4 text-sm">
        <div className="space-y-1.5">
          <label className="flex items-center gap-2"><input type="radio" checked={scope === 'all'} onChange={() => setScope('all')} />Complete newspaper ({pages.length} pages)</label>
          <label className="flex items-center gap-2"><input type="radio" checked={scope === 'current'} onChange={() => setScope('current')} />Current page only ({pages[current]?.name})</label>
          <label className="flex items-center gap-2"><input type="radio" checked={scope === 'pick'} onChange={() => setScope('pick')} />Selected pages</label>
          {scope === 'pick' && (
            <div className="ml-6 grid grid-cols-3 gap-1">
              {pages.map((p, i) => (
                <label key={i} className="flex items-center gap-1 text-xs"><input type="checkbox" checked={sel.includes(i)} onChange={() => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i].sort((a, b) => a - b)))} />{i + 1}. {p.name}</label>
              ))}
            </div>
          )}
        </div>
        <div className="space-y-1.5 border-t pt-3">
          <label className="flex items-center gap-2"><input type="checkbox" checked={includeBleed} onChange={(e) => setBleed(e.target.checked)} />Include bleed area</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={cropMarks} onChange={(e) => setCrop(e.target.checked)} />Add crop marks</label>
        </div>
        <p className="rounded bg-slate-50 p-2 text-xs text-slate-500">Rendered by a dedicated print renderer in headless Chromium: vector text with embedded Kannada, Hindi and Latin fonts, images resampled from the originals at 300 DPI, exact page dimensions.</p>
      </div>
    </Modal>
  );
}
