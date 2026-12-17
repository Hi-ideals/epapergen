import { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import MediaPicker from './MediaPicker';
import { useEditor } from '../../stores/editor';
import { api, errorMessage, assetUrl } from '../../api/client';
import { toast } from '../../stores/ui';
import { FONT_FAMILIES } from '@shared/fonts.js';
import { hasGradient, cssGradient } from '@shared/elements.js';
import GradientPicker from '../../components/GradientPicker';

export const AD_SIZES = {
  full: 'Full page', half: 'Half page', quarter: 'Quarter page', 'banner-h': 'Horizontal banner',
  'banner-v': 'Vertical banner', classified: 'Classified', custom: 'Custom size (mm)',
};

export default function AdEditor({ ad, onClose }) {
  const { media, projectId, refresh } = useEditor();
  const isNew = !ad.id;
  const [f, setF] = useState({
    name: ad.name || '', client_name: ad.client_name || '', size_type: ad.size_type || 'quarter',
    width_mm: ad.width_mm || '', height_mm: ad.height_mm || '', media_id: ad.media_id || null,
    target_page: ad.target_page || '', status: ad.status || 'active',
    design: { background: '#fff7ed', accent: '#b91c1c', textColor: '#111111', title: '', body: '', contact: '', titleFont: 'oswald', bodyFont: 'sans', ...(ad.design || {}) },
  });
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const setD = (k) => (e) => setF((x) => ({ ...x, design: { ...x.design, [k]: e.target.value } }));
  const img = media.find((m) => m.id === f.media_id);
  const save = async () => {
    setBusy(true);
    const body = {
      ...f, project_id: projectId, target_page: f.target_page ? Number(f.target_page) : null,
      width_mm: f.size_type === 'custom' ? Number(f.width_mm) : null, height_mm: f.size_type === 'custom' ? Number(f.height_mm) : null,
    };
    try {
      if (isNew) await api.post('/advertisements', body);
      else await api.put(`/advertisements/${ad.id}`, body);
      await refresh('ads');
      toast.success('Advertisement saved');
      onClose();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const d = f.design;
  return (
    <Modal title={isNew ? 'New advertisement' : 'Edit advertisement'} onClose={onClose} width="max-w-4xl"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={save} disabled={busy || !f.name}>{busy && <Spinner size={15} />}Save</button></>}>
      <div className="grid grid-cols-2 gap-6">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Ad name *</label><input className="input" value={f.name} onChange={set('name')} /></div>
            <div><label className="label">Client</label><input className="input" value={f.client_name} onChange={set('client_name')} /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Size</label><select className="input" value={f.size_type} onChange={set('size_type')}>{Object.entries(AD_SIZES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label className="label">Target page (blank = automatic)</label><input className="input" type="number" min={1} value={f.target_page} onChange={set('target_page')} /></div>
          </div>
          {f.size_type === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label">Width (mm)</label><input className="input" type="number" value={f.width_mm} onChange={set('width_mm')} /></div>
              <div><label className="label">Height (mm)</label><input className="input" type="number" value={f.height_mm} onChange={set('height_mm')} /></div>
            </div>
          )}
          <div><label className="label">Status</label><select className="input" value={f.status} onChange={set('status')}><option value="active">Active (included in auto layout)</option><option value="inactive">Inactive</option></select></div>
          <div>
            <label className="label">Artwork image (optional – replaces the custom design)</label>
            {img ? (
              <div className="relative"><img src={assetUrl(img.thumb_url)} className="h-28 w-full rounded object-cover" alt="" />
                <button className="absolute right-1 top-1 rounded bg-white p-1 text-red-600" onClick={() => setF((x) => ({ ...x, media_id: null }))}><X size={14} /></button></div>
            ) : <button className="btn-secondary w-full" onClick={() => setPicking(true)}><ImagePlus size={15} />Upload / choose artwork</button>}
          </div>
        </div>
        <div className={`space-y-3 ${img ? 'pointer-events-none opacity-40' : ''}`}>
          <div className="panel-title">Custom design</div>
          <div><label className="label">Title</label><input className="input" value={d.title} onChange={setD('title')} /></div>
          <div><label className="label">Body text</label><textarea className="input" rows={3} value={d.body} onChange={setD('body')} /></div>
          <div><label className="label">Contact line</label><input className="input" value={d.contact} onChange={setD('contact')} /></div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-3"><label className="label">Background</label>
              <GradientPicker compact value={{ color: d.background, gradient: d.gradient || null }} onChange={(v) => setF((x) => ({ ...x, design: { ...x.design, background: v.color || '#ffffff', gradient: v.gradient } }))} />
            </div>
            {[['accent', 'Title colour'], ['textColor', 'Text colour']].map(([k, l]) => (
              <div key={k}><label className="label">{l}</label><input type="color" className="h-9 w-full rounded border" value={d[k]} onChange={setD(k)} /></div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Title font</label><select className="input" value={d.titleFont} onChange={setD('titleFont')}>{FONT_FAMILIES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
            <div><label className="label">Body font</label><select className="input" value={d.bodyFont} onChange={setD('bodyFont')}>{FONT_FAMILIES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
          </div>
          <div className="rounded-md border-2 border-slate-800 p-4 text-center" style={{ background: hasGradient(d.gradient) ? cssGradient(d.gradient) : d.background }}>
            <div className="text-[10.5px] text-slate-500">ADVERTISEMENT · preview</div>
            <div className="text-xl font-bold" style={{ color: d.accent }}>{d.title || 'Title'}</div>
            <div className="text-sm" style={{ color: d.textColor }}>{d.body}</div>
            <div className="mt-2 text-xs font-bold" style={{ color: d.textColor }}>{d.contact}</div>
          </div>
        </div>
      </div>
      {picking && <MediaPicker kind="ad" onClose={() => setPicking(false)} onSelect={(m) => { setF((x) => ({ ...x, media_id: m.id })); setPicking(false); }} />}
    </Modal>
  );
}
