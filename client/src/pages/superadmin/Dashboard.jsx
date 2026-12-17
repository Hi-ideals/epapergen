import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, XCircle, AlarmClock, IndianRupee, FileText, Layers, FileDown, HardDrive, Plus } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';
import { PageHead, money, fmtDate, daysLeft, CountUp } from './SuperLayout';
import { FullPageLoader } from '../../components/Spinner';
import SignupChart from './SignupChart';

function Stat({ icon: I, label, value, tone, sub, format }) {
  return (
    <div className={`group relative overflow-hidden rounded-[1.35rem] p-5 text-white shadow-xl transition duration-300 hover:-translate-y-1.5 hover:shadow-2xl ${tone}`}>
      <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/15 transition duration-500 group-hover:scale-125" />
      <div className="pointer-events-none absolute -bottom-12 -left-6 h-32 w-32 rounded-full bg-black/10" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold uppercase tracking-wide text-white/80">{label}</div>
          <div className="mt-1 text-[34px] font-extrabold leading-none tracking-tight drop-shadow-sm">{typeof value === 'number' ? <CountUp value={value} format={format} /> : value}</div>
        </div>
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30 backdrop-blur transition duration-300 group-hover:rotate-6 group-hover:scale-110"><I size={24} /></div>
      </div>
      {sub && <div className="relative mt-3 text-[13.5px] font-medium text-white/85">{sub}</div>}
    </div>
  );
}

export default function Dashboard() {
  const [d, setD] = useState(null);
  useEffect(() => { api.get('/superadmin/dashboard').then((r) => setD(r.data)).catch((e) => toast.error(errorMessage(e))); }, []);
  if (!d) return <FullPageLoader />;
  const totalPlan = Math.max(1, d.plans.reduce((s, p) => s + p.accounts, 0));
  return (
    <div>
      <PageHead title="Dashboard" subtitle="All newspapers on the platform at a glance">
        <Link to="/superadmin/newspapers?new=1" className="btn-primary"><Plus size={16} />New newspaper</Link>
      </PageHead>
      <div className="space-y-6 p-8">
        <div className="stagger grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Stat icon={Building2} label="Newspapers" value={d.counts.total} tone="bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-600 shadow-violet-500/30" sub={`${d.counts.new_this_month} new this month`} />
          <Stat icon={CheckCircle2} label="Active" value={d.counts.active} tone="bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 shadow-teal-500/30" sub={`${d.counts.inactive} deactivated`} />
          <Stat icon={AlarmClock} label="Expiring in 7 days" value={d.counts.expiring} tone="bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 shadow-orange-500/30" sub={`${d.counts.expired} already expired`} />
          <Stat icon={IndianRupee} label="Monthly revenue" value={d.mrr} format={(n) => money(n, d.currency)} tone="bg-gradient-to-br from-pink-500 via-rose-500 to-red-500 shadow-rose-500/30" sub="Estimated, active paid plans" />
        </div>
        <div className="stagger grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <Stat icon={Layers} label="Editions" value={d.totals.projects} tone="bg-gradient-to-br from-slate-700 via-indigo-900 to-slate-900 shadow-indigo-900/30" />
          <Stat icon={FileText} label="Stories" value={d.totals.articles} tone="bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 shadow-blue-500/30" />
          <Stat icon={FileDown} label="PDF exports this month" value={d.totals.exports_month} tone="bg-gradient-to-br from-fuchsia-500 via-purple-600 to-indigo-700 shadow-purple-500/30" />
          <Stat icon={HardDrive} label="Picture storage" value={d.totals.media_mb} format={(n) => `${n} MB`} tone="bg-gradient-to-br from-lime-500 via-green-600 to-emerald-700 shadow-green-500/30" />
        </div>

        <div className="stagger grid gap-6 xl:grid-cols-3">
          <section className="sa-card p-5">
            <h3 className="mb-3 text-[16.5px] font-bold text-slate-800">Newspapers per plan</h3>
            <div className="space-y-3">
              {d.plans.map((p) => (
                <div key={p.id}>
                  <div className="mb-1 flex justify-between text-[13.5px]"><span className="font-semibold text-slate-700">{p.name}</span><span className="text-slate-600">{p.accounts}</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="grow-x h-full rounded-full" style={{ width: `${(p.accounts / totalPlan) * 100}%`, background: `linear-gradient(90deg, ${p.color}aa, ${p.color})` }} /></div>
                </div>
              ))}
            </div>
          </section>
          <section className="sa-card p-5">
            <h3 className="mb-3 text-[16.5px] font-bold text-slate-800">New newspapers (last 6 months)</h3>
            <SignupChart signups={d.signups} />
          </section>
          <section className="sa-card p-5">
            <h3 className="mb-3 text-[16.5px] font-bold text-slate-800">Expiring soon</h3>
            {d.expiringSoon.length ? (
              <ul className="divide-y divide-slate-100">
                {d.expiringSoon.map((u) => {
                  const left = daysLeft(u.plan_expires_at);
                  return (
                    <li key={u.id} className="flex items-center justify-between py-2">
                      <Link to={`/superadmin/newspapers/${u.id}`} className="min-w-0"><div className="truncate text-[14px] font-semibold text-slate-800 hover:text-indigo-700">{u.newspaper_name || u.name}</div><div className="text-[12.5px] text-slate-600">{u.plan_name} · {fmtDate(u.plan_expires_at)}</div></Link>
                      <span className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${left < 0 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>{left < 0 ? 'Expired' : `${left} d`}</span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-[14px] text-slate-600">Nothing expires in the next 14 days.</p>}
          </section>
        </div>

        <section className="sa-card p-5">
          <h3 className="mb-3 text-[16.5px] font-bold text-slate-800">Latest newspapers</h3>
          <div className="overflow-hidden rounded-2xl ring-1 ring-indigo-100"><table className="grad-table text-left text-[14.5px]">
            <thead><tr><th>Newspaper</th><th>Admin</th><th>Plan</th><th>Joined</th><th>Status</th></tr></thead>
            <tbody className="stagger">
              {d.recent.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5"><Link className="font-semibold text-slate-800 hover:text-indigo-700" to={`/superadmin/newspapers/${u.id}`}>{u.newspaper_name || '—'}</Link></td>
                  <td>{u.name}<div className="text-[12px] text-slate-600">{u.email}</div></td>
                  <td>{u.plan_name || <span className="text-slate-600">No plan</span>}</td>
                  <td>{fmtDate(u.created_at)}</td>
                  <td>{u.status === 'active' ? <span className="inline-flex items-center gap-1 text-emerald-700"><CheckCircle2 size={14} />Active</span> : <span className="inline-flex items-center gap-1 text-red-600"><XCircle size={14} />Inactive</span>}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      </div>
    </div>
  );
}
