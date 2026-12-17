import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, Power, KeyRound, Trash2, CalendarPlus, Save, Copy, RotateCcw } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { toast, confirmDialog } from '../../stores/ui';
import Modal from '../../components/Modal';
import { FullPageLoader } from '../../components/Spinner';
import { PageHead, fmtDate, daysLeft, money } from './SuperLayout';
import { StatusPill, useOpenAs } from './Newspapers';
import DomainsCard from './DomainsCard';
import SetPasswordModal from './SetPasswordModal';

const Card = ({ title, children, right }) => (
  <section className="sa-card p-5">
    <div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 text-[17px] font-bold text-slate-800"><span className="h-5 w-1.5 rounded-full bg-gradient-to-b from-indigo-500 to-fuchsia-500" />{title}</h3>{right}</div>
    {children}
  </section>
);

function Bar({ used, limit }) {
  if (limit == null) return <div className="h-2 rounded-full bg-gradient-to-r from-emerald-200 to-emerald-100" title="Unlimited" />;
  const pct = Math.min(100, limit ? (used / limit) * 100 : 100);
  return <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className={`grow-x h-full rounded-full ${pct >= 100 ? 'bg-gradient-to-r from-red-500 to-rose-600' : pct >= 80 ? 'bg-gradient-to-r from-amber-400 to-orange-500' : 'bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500'}`} style={{ width: `${pct}%` }} /></div>;
}

export default function NewspaperDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const openAs = useOpenAs();
  const [d, setD] = useState(null);
  const [plans, setPlans] = useState([]);
  const [profile, setProfile] = useState(null);
  const [sub, setSub] = useState({ plan_id: '', starts_at: '', expires_at: '', amount: '', note: '', send_email: true });
  const [limits, setLimits] = useState({});
  const [pwResult, setPwResult] = useState(null);
  const load = async () => {
    try {
      const { data } = await api.get(`/superadmin/admins/${id}`);
      setD(data);
      setProfile({ name: data.user.name, newspaper_name: data.user.newspaper_name, email: data.user.email, phone: data.user.phone || '', notes: data.user.notes || '' });
      setSub((s) => ({ ...s, plan_id: data.user.plan_id || '' }));
      setLimits(Object.fromEntries(data.limits.map((l) => [l.key, l.overridden ? (l.limit == null ? 'unlimited' : String(l.limit)) : ''])));
    } catch (e) { toast.error(errorMessage(e)); }
  };
  useEffect(() => { load(); api.get('/superadmin/plans').then((r) => setPlans(r.data)).catch(() => {}); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!d || !profile) return <FullPageLoader />;
  const u = d.user;
  const left = daysLeft(u.plan_expires_at);
  const run = async (fn, ok) => { try { await fn(); if (ok) toast.success(ok); await load(); } catch (e) { toast.error(errorMessage(e)); } };

  const saveProfile = () => run(() => api.put(`/superadmin/admins/${id}`, profile), 'Details saved');
  const toggle = () => run(() => api.put(`/superadmin/admins/${id}/status`, { status: u.status === 'active' ? 'inactive' : 'active' }), u.status === 'active' ? 'Newspaper deactivated' : 'Newspaper activated');
  const savePlan = () => run(async () => { await api.put(`/superadmin/admins/${id}/plan`, {
    plan_id: sub.plan_id ? Number(sub.plan_id) : null, starts_at: sub.starts_at || null, expires_at: sub.expires_at || null,
    amount: sub.amount === '' ? null : Number(sub.amount), note: sub.note || null, send_email: sub.send_email,
  }); setSub((x) => ({ ...x, starts_at: '', expires_at: '', amount: '', note: '' })); }, 'Subscription saved');
  // +N days only fills in "Valid until" (from the date already in the box, else the current expiry if it is
  // still in the future, else today). Nothing is saved until "Save subscription".
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const extend = (days) => setSub((x) => {
    const cur = x.expires_at ? new Date(`${x.expires_at}T00:00:00`)
      : u.plan_expires_at && new Date(u.plan_expires_at) > new Date() ? new Date(u.plan_expires_at) : new Date();
    cur.setDate(cur.getDate() + days);
    return { ...x, expires_at: ymd(cur), note: !x.note || x.note.startsWith('Extended to ') ? `Extended to ${fmtDate(cur)}` : x.note };
  });
  const pending = sub.expires_at || sub.starts_at || String(sub.plan_id || '') !== String(u.plan_id || '') || sub.amount !== '';
  const saveLimits = () => run(() => api.put(`/superadmin/admins/${id}/limits`, Object.fromEntries(Object.entries(limits).map(([k, v]) => [k, v === '' ? 'plan' : v === 'unlimited' ? null : Math.max(0, parseInt(v, 10) || 0)]))), 'Limits saved');
  const resetPw = () => setPwResult(true);
  const remove = async () => {
    const typed = window.prompt(`This permanently deletes ${u.newspaper_name || u.name} with ALL its editions, stories, pictures and ads.\n\nType the admin email (${u.email}) to confirm:`);
    if (typed == null) return;
    try { await api.delete(`/superadmin/admins/${id}?confirm=${encodeURIComponent(typed.trim())}`); toast.success('Newspaper deleted'); nav('/superadmin/newspapers'); } catch (e) { toast.error(errorMessage(e)); }
  };
  const selPlan = plans.find((p) => String(p.id) === String(sub.plan_id));

  return (
    <div>
      <PageHead title={u.newspaper_name || u.name} subtitle={`${u.name} · ${u.email} · joined ${fmtDate(u.created_at)}`}>
        <Link to="/superadmin/newspapers" className="btn-secondary"><ArrowLeft size={16} />All newspapers</Link>
        <button className={u.status === 'active' ? 'btn-secondary !text-red-600' : 'btn-primary'} onClick={toggle}><Power size={16} />{u.status === 'active' ? 'Deactivate' : 'Activate'}</button>
        <button className="btn-primary" onClick={() => openAs(u.id)}><ExternalLink size={16} />Open e-paper</button>
      </PageHead>
      <div className="stagger grid gap-6 p-8 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card title="Subscription" right={<StatusPill u={{ ...u, expired: d.expired }} />}>
            <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-1 rounded-xl bg-slate-50 p-3 text-[14px] ring-1 ring-slate-200">
              <div><span className="text-slate-600">Plan: </span><b>{d.plan?.name || 'No plan (unlimited)'}</b></div>
              <div><span className="text-slate-600">Started: </span>{fmtDate(u.plan_started_at)}</div>
              <div><span className="text-slate-600">Valid until: </span><b className={left != null && left < 0 ? 'text-red-600' : ''}>{fmtDate(u.plan_expires_at)}</b>{left != null && <span className="text-slate-600"> ({left < 0 ? `expired ${-left} d ago` : `${left} d left`})</span>}</div>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <div className="col-span-2 lg:col-span-1"><label className="label">Plan</label>
                <select className="input" value={sub.plan_id} onChange={(e) => setSub({ ...sub, plan_id: e.target.value })}><option value="">No plan (unlimited)</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {money(p.price, p.currency)}/{p.billing_period}</option>)}</select></div>
              <div><label className="label">Starts</label><input className="input" type="date" value={sub.starts_at} onChange={(e) => setSub({ ...sub, starts_at: e.target.value })} /></div>
              <div><label className="label">Valid until</label><input className="input" type="date" value={sub.expires_at} onChange={(e) => setSub({ ...sub, expires_at: e.target.value })} /></div>
              <div><label className="label">Amount received</label><input className="input" type="number" min={0} value={sub.amount} onChange={(e) => setSub({ ...sub, amount: e.target.value })} placeholder={selPlan ? String(selPlan.price) : ''} /></div>
              <div className="col-span-2"><label className="label">Note</label><input className="input" value={sub.note} onChange={(e) => setSub({ ...sub, note: e.target.value })} placeholder="e.g. paid by UPI, invoice #123" /></div>
            </div>
            {pending && (
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[13.5px] font-semibold text-amber-800 ring-1 ring-amber-200">
                Not saved yet{sub.expires_at ? ` — new “Valid until”: ${fmtDate(`${sub.expires_at}T00:00:00`)}` : ''}. Click “Save subscription” to apply it.
              </div>
            )}
            <p className="mt-1 text-[12.5px] text-slate-600">Empty dates: starts today and runs for the plan’s duration{selPlan?.duration_days ? ` (${selPlan.duration_days} days)` : ''}.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button className="btn-primary" onClick={savePlan}><Save size={15} />Save subscription</button>
              <span className="mx-1 h-6 w-px bg-slate-200" />
              {[7, 30, 90, 365].map((n) => <button key={n} className="btn-secondary !px-2.5 !py-1.5 text-[13px]" onClick={() => extend(n)} disabled={!sub.plan_id}><CalendarPlus size={14} />+{n} days</button>)}
              {pending && <button className="btn-secondary !px-2.5 !py-1.5 text-[13px] !text-slate-600" title="Clear the changes" onClick={() => setSub((x) => ({ ...x, plan_id: u.plan_id || '', starts_at: '', expires_at: '', amount: '', note: '' }))}><RotateCcw size={14} />Undo</button>}
              <label className="ml-auto flex items-center gap-1.5 text-[13px] text-slate-600"><input type="checkbox" className="accent-indigo-600" checked={sub.send_email} onChange={(e) => setSub({ ...sub, send_email: e.target.checked })} />Email the admin</label>
            </div>
          </Card>

          <DomainsCard userId={u.id} />

          <Card title="Limits & usage" right={<button className="btn-primary !py-1.5 text-[13px]" onClick={saveLimits}><Save size={14} />Save limits</button>}>
            <p className="mb-3 text-[13px] text-slate-600">The plan sets the limits. To give this newspaper its own limit (for example more stories), type a number; type <b>unlimited</b> for no limit; leave empty to use the plan.</p>
            <div className="space-y-3">
              {d.limits.map((l) => (
                <div key={l.key} className="grid grid-cols-12 items-center gap-3">
                  <div className="col-span-4 text-[14px] font-semibold text-slate-700">{l.label}</div>
                  <div className="col-span-4"><Bar used={l.used} limit={l.limit} /><div className="mt-0.5 text-[12px] text-slate-600">{l.used} used of {l.limit == null ? 'unlimited' : l.limit}</div></div>
                  <div className="col-span-2 text-[12.5px] text-slate-600">Plan: {d.plan ? (l.planLimit == null ? '∞' : l.planLimit) : '∞'}</div>
                  <div className="col-span-2"><input className={`input-sm ${limits[l.key] ? '!border-indigo-400 !bg-indigo-50' : ''}`} value={limits[l.key] ?? ''} placeholder="plan" onChange={(e) => setLimits({ ...limits, [l.key]: e.target.value })} /></div>
                </div>
              ))}
            </div>
            {Object.values(limits).some(Boolean) && <button className="btn-secondary mt-3 !py-1 text-[12.5px]" onClick={() => setLimits(Object.fromEntries(Object.keys(limits).map((k) => [k, ''])))}><RotateCcw size={13} />Use the plan for all</button>}
          </Card>

          <Card title={`E-paper editions (${d.projects.length})`}>
            {d.projects.length ? (
              <ul className="divide-y divide-slate-100 text-[14px]">
                {d.projects.map((p) => <li key={p.id} className="flex justify-between py-2"><span className="font-semibold text-slate-700">{p.name}</span><span className="text-slate-600">{p.pages} pages · edited {fmtDate(p.updated_at)}</span></li>)}
              </ul>
            ) : <p className="text-[14px] text-slate-600">No editions yet.</p>}
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Details" right={<button className="btn-primary !py-1.5 text-[13px]" onClick={saveProfile}><Save size={14} />Save</button>}>
            <div className="space-y-2.5">
              {[['newspaper_name', 'Newspaper name'], ['name', 'Admin name'], ['email', 'Email'], ['phone', 'Phone']].map(([k, l]) => (
                <div key={k}><label className="label">{l}</label><input className="input" value={profile[k] || ''} onChange={(e) => setProfile({ ...profile, [k]: e.target.value })} /></div>
              ))}
              <div><label className="label">Notes</label><textarea className="input" rows={3} value={profile.notes} onChange={(e) => setProfile({ ...profile, notes: e.target.value })} /></div>
              <div className="text-[12.5px] text-slate-600">Last sign-in: {u.last_login_at ? new Date(u.last_login_at).toLocaleString('en-IN') : 'never'}</div>
            </div>
          </Card>
          <Card title="Account">
            <div className="space-y-2">
              <button className="btn-secondary w-full" onClick={resetPw}><KeyRound size={15} />View / change password</button>
              <button className="btn-secondary w-full !text-red-600 hover:!bg-red-50" onClick={remove}><Trash2 size={15} />Delete newspaper</button>
            </div>
          </Card>
          <Card title="Subscription history">
            <ul className="space-y-2 text-[13px]">
              {d.history.map((h) => (
                <li key={h.id} className="rounded-lg bg-slate-50 p-2 ring-1 ring-slate-100">
                  <div className="flex justify-between"><b className="capitalize">{h.action}</b><span className="text-slate-600">{fmtDate(h.created_at)}</span></div>
                  <div className="text-slate-600">{h.plan_name || '—'}{h.expires_at ? ` · until ${fmtDate(h.expires_at)}` : ''}{h.amount != null ? ` · ${money(h.amount)}` : ''}</div>
                  {h.note && <div className="text-slate-600">{h.note}</div>}
                </li>
              ))}
              {!d.history.length && <li className="text-slate-600">Nothing yet.</li>}
            </ul>
          </Card>
          <Card title="Recent activity">
            <ul className="space-y-1 text-[13px]">
              {d.activity.map((a, i) => <li key={i} className="flex justify-between gap-2"><span className="truncate text-slate-700">{a.action}</span><span className="shrink-0 text-slate-600">{fmtDate(a.created_at)}</span></li>)}
              {!d.activity.length && <li className="text-slate-600">No activity yet.</li>}
            </ul>
          </Card>
        </div>
      </div>
      {pwResult && <SetPasswordModal user={u} onClose={() => setPwResult(null)} />}
    </div>
  );
}
