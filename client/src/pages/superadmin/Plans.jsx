import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Star, Check, Infinity as Inf } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { toast, confirmDialog } from '../../stores/ui';
import Modal from '../../components/Modal';
import { PageHead, money } from './SuperLayout';

const LIMITS = [
  ['max_articles', 'Stories in total'],
  ['max_articles_month', 'New stories per month'],
  ['max_pages', 'Pages per edition'],
  ['max_projects', 'Editions / projects'],
  ['max_ads', 'Advertisements'],
  ['max_media_mb', 'Picture storage (MB)'],
  ['max_exports_month', 'PDF exports per month'],
];
const PERIODS = [['monthly', 'Monthly (30 days)'], ['quarterly', 'Quarterly (90 days)'], ['yearly', 'Yearly (365 days)'], ['lifetime', 'Lifetime (never expires)'], ['custom', 'Custom number of days']];
const COLORS = ['#64748b', '#2563eb', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#b45309', '#16a34a', '#0891b2', '#0f172a'];
const EMPTY = { name: '', description: '', price: 0, currency: 'INR', billing_period: 'monthly', duration_days: 30, color: '#4f46e5', is_active: true, is_default: false, sort_order: 0, ...Object.fromEntries(LIMITS.map(([k]) => [k, null])) };

function PlanEditor({ plan, onClose, onSaved }) {
  const [f, setF] = useState(() => ({ ...EMPTY, ...plan }));
  const [busy, setBusy] = useState(false);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true);
    const body = {
      name: f.name, description: f.description || null, price: Number(f.price) || 0, currency: f.currency || 'INR', billing_period: f.billing_period,
      duration_days: f.billing_period === 'custom' ? Math.max(1, Number(f.duration_days) || 30) : null,
      color: f.color, is_active: !!f.is_active, is_default: !!f.is_default, sort_order: Number(f.sort_order) || 0, features: f.features || {},
      ...Object.fromEntries(LIMITS.map(([k]) => [k, f[k] === null || f[k] === '' ? null : Math.max(0, parseInt(f[k], 10) || 0)])),
    };
    try {
      if (plan?.id) await api.put(`/superadmin/plans/${plan.id}`, body); else await api.post('/superadmin/plans', body);
      toast.success('Plan saved'); onSaved(); onClose();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Modal title={plan?.id ? `Edit plan: ${plan.name}` : 'New plan'} onClose={onClose} width="max-w-3xl"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy || f.name.trim().length < 2} onClick={save}>Save plan</button></>}>
      <div className="grid grid-cols-12 gap-3">
        <div className="col-span-6"><label className="label">Plan name</label><input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Gold" /></div>
        <div className="col-span-3"><label className="label">Price</label><input className="input" type="number" min={0} value={f.price} onChange={(e) => set('price', e.target.value)} /></div>
        <div className="col-span-3"><label className="label">Currency</label><input className="input" value={f.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></div>
        <div className="col-span-12"><label className="label">Description</label><input className="input" value={f.description || ''} onChange={(e) => set('description', e.target.value)} placeholder="Who is this plan for?" /></div>
        <div className="col-span-6"><label className="label">Billing period</label><select className="input" value={f.billing_period} onChange={(e) => set('billing_period', e.target.value)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        {f.billing_period === 'custom' && <div className="col-span-3"><label className="label">Days</label><input className="input" type="number" min={1} value={f.duration_days || ''} onChange={(e) => set('duration_days', e.target.value)} /></div>}
        <div className="col-span-12 mt-1">
          <div className="panel-title">Limits — leave empty for unlimited</div>
          <div className="grid grid-cols-2 gap-x-5 gap-y-2 lg:grid-cols-3">
            {LIMITS.map(([k, l]) => (
              <div key={k}><label className="label">{l}</label>
                <div className="relative"><input className="input !pr-10" type="number" min={0} value={f[k] ?? ''} onChange={(e) => set(k, e.target.value === '' ? null : e.target.value)} placeholder="Unlimited" />
                  {f[k] == null && <Inf size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-500" />}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="col-span-12"><label className="label">Colour</label>
          <div className="flex gap-1.5">{COLORS.map((c) => <button key={c} type="button" onClick={() => set('color', c)} className={`h-8 w-8 rounded-lg ring-offset-2 ${f.color === c ? 'ring-2 ring-indigo-500' : ''}`} style={{ background: c }} />)}</div></div>
        <div className="col-span-12 flex flex-wrap gap-5 text-[14px] text-slate-700">
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-indigo-600" checked={!!f.is_active} onChange={(e) => set('is_active', e.target.checked)} />Plan is on (can be given to newspapers)</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-indigo-600" checked={!!f.is_default} onChange={(e) => set('is_default', e.target.checked)} />Default plan for self sign-ups</label>
          <label className="flex items-center gap-2">Order <input className="input-sm !w-16" type="number" value={f.sort_order} onChange={(e) => set('sort_order', e.target.value)} /></label>
        </div>
      </div>
    </Modal>
  );
}

export default function Plans() {
  const [plans, setPlans] = useState(null);
  const [editing, setEditing] = useState(null);
  const load = () => api.get('/superadmin/plans').then((r) => setPlans(r.data)).catch((e) => toast.error(errorMessage(e)));
  useEffect(() => { load(); }, []);
  const remove = async (p) => {
    if (!(await confirmDialog({ title: `Delete “${p.name}”?`, message: 'Plans used by newspapers cannot be deleted — switch them off instead.', confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/superadmin/plans/${p.id}`); toast.success('Plan deleted'); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <div>
      <PageHead title="Subscription plans" subtitle="Price, duration and limits (stories, pages, storage, exports) for each plan">
        <button className="btn-primary" onClick={() => setEditing({})}><Plus size={16} />New plan</button>
      </PageHead>
      <div className="stagger grid gap-6 p-8 md:grid-cols-2 2xl:grid-cols-4">
        {plans?.map((p) => (
          <div key={p.id} className={`flex flex-col sa-card sa-card-static overflow-hidden ${p.is_active ? '' : 'opacity-60'}`}>
            <div className="relative overflow-hidden p-6 text-white" style={{ background: `linear-gradient(135deg, ${p.color}, ${p.color}bb 55%, #db2777aa)` }}>
              <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15 transition duration-500 group-hover:scale-125" />
              <div className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-0 transition-all duration-700 group-hover:left-[130%] group-hover:opacity-100" />
              <div className="flex items-start justify-between">
                <div className="relative text-[21px] font-extrabold">{p.name}</div>
                <div className="flex gap-1">{p.is_default && <span className="flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[11.5px] font-bold"><Star size={11} />Default</span>}{!p.is_active && <span className="rounded-full bg-black/25 px-2 py-0.5 text-[11.5px] font-bold">Off</span>}</div>
              </div>
              <div className="relative mt-3 text-[34px] font-extrabold leading-none drop-shadow-sm">{money(p.price, p.currency)}<span className="text-[14px] font-semibold opacity-80"> / {p.billing_period === 'custom' ? `${p.duration_days} days` : p.billing_period}</span></div>
              <div className="relative mt-2 text-[14px] opacity-90">{p.description}</div>
            </div>
            <ul className="flex-1 space-y-2 p-6 text-[14.5px]">
              {LIMITS.map(([k, l]) => (
                <li key={k} className="flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-slate-600"><Check size={14} className="text-emerald-500" />{l}</span><b className="text-slate-800">{p[k] == null ? 'Unlimited' : p[k]}</b></li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
              <span className="text-[13px] text-slate-600">{p.accounts} newspaper{p.accounts === 1 ? '' : 's'}</span>
              <div className="flex gap-1">
                <button className="rounded-lg p-2 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700" title="Edit" onClick={() => setEditing(p)}><Pencil size={16} /></button>
                <button className="rounded-lg p-2 text-slate-600 hover:bg-red-50 hover:text-red-600" title="Delete" onClick={() => remove(p)}><Trash2 size={16} /></button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {editing && <PlanEditor plan={editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}
