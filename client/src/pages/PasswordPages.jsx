// "Forgot password" and "Choose a new password" pages (newspaper and super admin portals).
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { KeyRound, Mail, Lock, ArrowLeft } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import Spinner from '../components/Spinner';

function Shell({ sa, title, subtitle, children }) {
  return (
    <div className={`flex min-h-full items-center justify-center p-4 ${sa ? 'bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950' : 'bg-gradient-to-br from-[#0b1035] via-[#3b1d8f] to-[#0e7490]'}`}>
      <div className="w-full max-w-md rounded-3xl bg-white/90 p-8 shadow-2xl ring-1 ring-white/50 backdrop-blur-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg ${sa ? 'bg-gradient-to-br from-amber-500 to-orange-700' : 'bg-gradient-to-br from-blue-500 via-indigo-600 to-fuchsia-600'}`}><KeyRound size={24} /></div>
          <div><h2 className="text-xl font-extrabold text-slate-800">{title}</h2><p className="text-[14px] text-slate-500">{subtitle}</p></div>
        </div>
        {children}
        <Link to={sa ? '/superadmin/login' : '/login'} className="mt-6 inline-flex items-center gap-1 text-[14px] font-semibold text-indigo-600 hover:underline"><ArrowLeft size={15} />Back to sign in</Link>
      </div>
    </div>
  );
}
const inputCls = 'w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-3 text-[15px] outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-400/20';

export function ForgotPassword({ sa = false }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(''); setMsg('');
    try { setMsg((await api.post('/auth/forgot', { email, portal: sa ? 'superadmin' : 'app' })).data.message); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  };
  return (
    <Shell sa={sa} title="Forgot your password?" subtitle="We will email you a link to choose a new one">
      <form onSubmit={submit} className="space-y-4">
        <div className="relative"><Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-400" />
          <input className={inputCls} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
        {msg && <div className="rounded-xl bg-emerald-50 p-3 text-[14px] text-emerald-800 ring-1 ring-emerald-200">{msg}</div>}
        {err && <div className="rounded-xl bg-red-50 p-3 text-[14px] text-red-700 ring-1 ring-red-200">{err}</div>}
        <button className="btn-primary w-full !py-3" disabled={busy}>{busy && <Spinner size={16} />}Send reset link</button>
      </form>
    </Shell>
  );
}

export function ResetPassword({ sa = false }) {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (pw !== pw2) return setErr('The two passwords are not the same.');
    setBusy(true); setErr('');
    try { await api.post('/auth/reset', { token: params.get('token') || '', password: pw }); setDone(true); setTimeout(() => nav(sa ? '/superadmin/login' : '/login'), 2500); } catch (x) { setErr(errorMessage(x)); } finally { setBusy(false); }
  };
  return (
    <Shell sa={sa} title="Choose a new password" subtitle="At least 8 characters">
      {done ? <div className="rounded-xl bg-emerald-50 p-3 text-[14px] text-emerald-800 ring-1 ring-emerald-200">Password changed. Taking you to sign in…</div> : (
        <form onSubmit={submit} className="space-y-3">
          {[[pw, setPw, 'New password'], [pw2, setPw2, 'Repeat the new password']].map(([v, f, ph]) => (
            <div key={ph} className="relative"><Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-400" />
              <input className={inputCls} type="password" required minLength={8} value={v} onChange={(e) => f(e.target.value)} placeholder={ph} /></div>
          ))}
          {err && <div className="rounded-xl bg-red-50 p-3 text-[14px] text-red-700 ring-1 ring-red-200">{err}</div>}
          <button className="btn-primary w-full !py-3" disabled={busy}>{busy && <Spinner size={16} />}Save new password</button>
        </form>
      )}
    </Shell>
  );
}
