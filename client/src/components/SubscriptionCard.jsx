// The newspaper's plan, validity and how much of each limit is used (Projects dashboard).
import { useEffect, useState } from 'react';
import { CreditCard, AlertTriangle } from 'lucide-react';
import { api } from '../api/client';

const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default function SubscriptionCard({ refreshKey }) {
  const [s, setS] = useState(null);
  useEffect(() => { api.get('/auth/subscription').then((r) => setS(r.data)).catch(() => setS(null)); }, [refreshKey]);
  if (!s || s.unlimited) return null;
  const left = s.expiresAt ? Math.ceil((new Date(s.expiresAt) - Date.now()) / 86400000) : null;
  return (
    <div className="mb-6 overflow-hidden rounded-2xl bg-white shadow-md shadow-indigo-900/5 ring-1 ring-indigo-100">
      {s.expired ? (
        <div className="flex items-center gap-2 bg-red-50 px-5 py-2.5 text-[14px] font-semibold text-red-700"><AlertTriangle size={16} />Your subscription expired on {fmt(s.expiresAt)}. You can still open your work, but new stories, pages and PDF exports are paused until it is renewed.</div>
      ) : left != null && left <= 7 ? (
        <div className="flex items-center gap-2 bg-amber-50 px-5 py-2.5 text-[14px] font-semibold text-amber-800"><AlertTriangle size={16} />Your subscription ends in {left} day{left === 1 ? '' : 's'} ({fmt(s.expiresAt)}). Contact the platform administrator to renew.</div>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-8 gap-y-4 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow" style={{ background: s.plan?.color || '#4f46e5' }}><CreditCard size={20} /></div>
          <div><div className="text-[12.5px] font-semibold uppercase tracking-wide text-slate-400">Your plan</div><div className="text-[18px] font-extrabold text-slate-800">{s.plan?.name}</div>
            <div className="text-[12.5px] text-slate-500">{s.expiresAt ? `Valid until ${fmt(s.expiresAt)}` : 'Never expires'}</div></div>
        </div>
        <div className="grid flex-1 grid-cols-2 gap-x-6 gap-y-2.5 md:grid-cols-4">
          {s.limits.filter((l) => l.limit != null).map((l) => {
            const pct = Math.min(100, l.limit ? (l.used / l.limit) * 100 : 100);
            return (
              <div key={l.key} title={l.label}>
                <div className="flex justify-between text-[12.5px]"><span className="truncate text-slate-600">{l.label}</span><b className={pct >= 100 ? 'text-red-600' : 'text-slate-700'}>{l.used}/{l.limit}</b></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${pct >= 100 ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-indigo-500'}`} style={{ width: `${pct}%` }} /></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
