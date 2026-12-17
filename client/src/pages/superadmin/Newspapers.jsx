import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Search, ExternalLink, Power, Copy } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';
import { useAuth } from '../../stores/auth';
import Modal from '../../components/Modal';
import { PageHead, fmtDate, daysLeft } from './SuperLayout';

export function StatusPill({ u }) {
  if (u.status !== 'active') return <span className="rounded-full bg-red-100 px-2 py-0.5 text-[12px] font-bold text-red-700">Inactive</span>;
  if (u.expired) return <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[12px] font-bold text-orange-700">Expired</span>;
  return <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[12px] font-bold text-emerald-700">Active</span>;
}

/** Shared "open this newspaper" action. */
export function useOpenAs() {
  const openAs = useAuth((s) => s.openAs);
  const nav = useNavigate();
  return async (id) => {
    try {
      const { data } = await api.post(`/superadmin/admins/${id}/impersonate`);
      openAs(data.token, data.user);
      nav('/');
    } catch (e) { toast.error(errorMessage(e)); }
  };
}

export function CreateNewspaper({ plans, onClose, onCreated }) {
  const [f, setF] = useState({ name: '', newspaper_name: '', email: '', phone: '', password: '', plan_id: plans.find((p) => p.is_default)?.id || plans[0]?.id || '', expires_at: '', status: 'active', send_email: true, notes: '' });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  // plans may arrive after the form opened: pre-select the default plan then
  useEffect(() => {
    if (plans.length) setF((x) => (x.plan_id || x.touchedPlan ? x : { ...x, plan_id: plans.find((p) => p.is_default)?.id || plans[0].id }));
  }, [plans]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/superadmin/admins', { ...f, plan_id: f.plan_id ? Number(f.plan_id) : null, password: f.password || null, expires_at: f.expires_at || null, phone: f.phone || null });
      setResult(data);
      onCreated?.();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  if (result) {
    return (
      <Modal title="Newspaper created" onClose={onClose} width="max-w-md" footer={<button className="btn-primary" onClick={onClose}>Done</button>}>
        <p className="text-[14.5px] text-slate-600">Give these sign-in details to the newspaper admin:</p>
        <div className="mt-3 space-y-1 rounded-xl bg-slate-50 p-3 font-mono text-[14px] ring-1 ring-slate-200">
          <div>Sign-in page: {location.origin}/login</div><div>Email: {result.user.email}</div><div>Password: <b>{result.password}</b></div>
        </div>
        <button className="btn-secondary mt-2 !py-1 text-[13px]" onClick={() => { navigator.clipboard?.writeText(`Sign in: ${location.origin}/login\nEmail: ${result.user.email}\nPassword: ${result.password}`); toast.success('Copied'); }}><Copy size={13} />Copy</button>
        <p className={`mt-3 rounded-lg p-2 text-[13px] ${result.mail?.sent ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
          {result.mail?.sent ? 'A welcome email with these details was sent.' : result.mail ? `Welcome email not sent: ${result.mail.error}` : 'No email was sent.'}
        </p>
      </Modal>
    );
  }
  return (
    <Modal title="New newspaper (admin account)" onClose={onClose} width="max-w-2xl"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy || !f.name || !f.email} onClick={save}>Create newspaper</button></>}>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Newspaper name</label><input className="input" value={f.newspaper_name} onChange={set('newspaper_name')} placeholder="Kashi Putra" /></div>
        <div><label className="label">Admin name *</label><input className="input" value={f.name} onChange={set('name')} placeholder="Full name" /></div>
        <div><label className="label">Admin email *</label><input className="input" type="email" value={f.email} onChange={set('email')} /></div>
        <div><label className="label">Phone</label><input className="input" value={f.phone} onChange={set('phone')} /></div>
        <div><label className="label">Password</label><input className="input" value={f.password} onChange={set('password')} placeholder="Leave empty to generate one" /></div>
        <div><label className="label">Status</label><select className="input" value={f.status} onChange={set('status')}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
        <div><label className="label">Plan</label>
          <select className="input" value={f.plan_id} onChange={(e) => setF({ ...f, plan_id: e.target.value, touchedPlan: true })}>
            <option value="">No plan (unlimited)</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name}{p.is_active ? '' : ' (switched off)'}</option>)}
          </select></div>
        <div><label className="label">Valid until (optional)</label><input className="input" type="date" value={f.expires_at} onChange={set('expires_at')} /><p className="mt-0.5 text-[12px] text-slate-600">Empty = the plan’s own duration.</p></div>
        <div className="col-span-2"><label className="label">Notes (only you see these)</label><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></div>
        <label className="col-span-2 flex items-center gap-2 text-[14px] text-slate-700"><input type="checkbox" className="accent-indigo-600" checked={f.send_email} onChange={set('send_email')} />Email the sign-in details to the admin (needs SMTP)</label>
      </div>
    </Modal>
  );
}

export default function Newspapers() {
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState(null);
  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [planId, setPlanId] = useState('');
  const creating = params.get('new') === '1';
  const openAs = useOpenAs();
  const load = async () => {
    try {
      const q = new URLSearchParams({ ...(search ? { search } : {}), ...(status ? { status } : {}), ...(planId ? { plan_id: planId } : {}) });
      setRows((await api.get(`/superadmin/admins?${q}`)).data);
    } catch (e) { toast.error(errorMessage(e)); setRows([]); }
  };
  useEffect(() => { api.get('/superadmin/plans').then((r) => setPlans(r.data)).catch(() => {}); }, []);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [search, status, planId]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = async (u) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    try { await api.put(`/superadmin/admins/${u.id}/status`, { status: next }); toast.success(next === 'active' ? 'Newspaper activated' : 'Newspaper deactivated — its users are signed out'); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <div>
      <PageHead title="Newspapers" subtitle="Every newspaper has its own admin, its own e-paper designs, stories and pictures">
        <button className="btn-primary" onClick={() => setParams({ new: '1' })}><Plus size={16} />New newspaper</button>
      </PageHead>
      <div className="p-8">
        <div className="mb-4 flex flex-wrap gap-2">
          <div className="relative min-w-[260px] flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-600" /><input className="input !pl-9" placeholder="Search newspaper, admin, email, phone, domain…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <select className="input !w-44" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="expired">Expired plan</option></select>
          <select className="input !w-48" value={planId} onChange={(e) => setPlanId(e.target.value)}><option value="">All plans</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        </div>
        <div className="sa-card sa-card-static overflow-hidden">
          <table className="grad-table text-left text-[15px]">
            <thead>
              <tr><th className="px-4 py-2.5">Newspaper</th><th>Plan</th><th>Valid until</th><th className="text-center">Editions</th><th className="text-center">Stories</th><th>Last sign-in</th><th>Status</th><th className="pr-4 text-right">Actions</th></tr>
            </thead>
            <tbody className="stagger">
              {rows?.map((u) => {
                const left = daysLeft(u.plan_expires_at);
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3"><Link to={`/superadmin/newspapers/${u.id}`} className="font-bold text-slate-800 hover:text-indigo-700">{u.newspaper_name || u.name}</Link><div className="text-[12.5px] text-slate-600">{u.name} · {u.email}</div>{u.domain && <a href={`https://${u.domain}/login`} target="_blank" rel="noreferrer" className="font-mono text-[12px] text-indigo-600 hover:underline">{u.domain}</a>}</td>
                    <td>{u.plan_name ? <span className="rounded-full px-2 py-0.5 text-[12.5px] font-semibold text-white" style={{ background: u.plan_color }}>{u.plan_name}</span> : <span className="text-[13px] text-slate-600">No plan</span>}</td>
                    <td>{fmtDate(u.plan_expires_at)}{left != null && <div className={`text-[12px] ${left < 0 ? 'text-red-600' : left <= 7 ? 'text-amber-600' : 'text-slate-600'}`}>{left < 0 ? `${-left} days ago` : `${left} days left`}</div>}</td>
                    <td className="text-center">{u.projects}</td>
                    <td className="text-center">{u.articles}</td>
                    <td className="text-[13px] text-slate-600">{u.last_login_at ? fmtDate(u.last_login_at) : 'Never'}</td>
                    <td><StatusPill u={u} /></td>
                    <td className="pr-4">
                      <div className="flex justify-end gap-1">
                        <button title={u.status === 'active' ? 'Deactivate' : 'Activate'} onClick={() => toggle(u)} className={`rounded-lg p-2 ${u.status === 'active' ? 'text-emerald-600 hover:bg-red-50 hover:text-red-600' : 'text-red-500 hover:bg-emerald-50 hover:text-emerald-600'}`}><Power size={16} /></button>
                        <button title="Open this newspaper (work in its e-paper)" onClick={() => openAs(u.id)} className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"><ExternalLink size={16} /></button>
                        <Link to={`/superadmin/newspapers/${u.id}`} className="rounded-lg px-2.5 py-1.5 text-[13px] font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50">Manage</Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows && !rows.length && <p className="p-8 text-center text-slate-600">No newspapers found.</p>}
        </div>
      </div>
      {creating && <CreateNewspaper plans={plans} onClose={() => setParams({})} onCreated={load} />}
    </div>
  );
}
