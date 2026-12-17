// Separate sign-in for the platform owner (super admin).
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, Eye, EyeOff, ArrowRight, Building2, CreditCard, Server } from 'lucide-react';
import { useAuth } from '../../stores/auth';
import { api, errorMessage } from '../../api/client';
import Spinner from '../../components/Spinner';

export default function SuperLogin() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => { const m = sessionStorage.getItem('epaper_login_msg'); sessionStorage.removeItem('epaper_login_msg'); return m || ''; });
  const [reset, setReset] = useState(false);
  useEffect(() => { api.get('/auth/platform').then((r) => setReset(r.data.passwordReset)).catch(() => {}); }, []);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try { await login(form.email, form.password, 'superadmin'); nav('/superadmin', { replace: true }); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  const inputCls = 'w-full rounded-xl border border-white/10 bg-white/5 py-3 pl-11 pr-3 text-[15px] text-white outline-none transition placeholder:text-slate-500 focus:border-amber-400/60 focus:bg-white/10 focus:ring-4 focus:ring-amber-400/15';
  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-[#111827] to-[#2a1606] p-4">
      <div className="pointer-events-none absolute -left-32 top-10 h-[420px] w-[420px] rounded-full bg-amber-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[480px] w-[480px] rounded-full bg-indigo-600/25 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      <div className="relative z-10 grid w-full max-w-5xl items-center gap-10 lg:grid-cols-2">
        <div className="hidden text-white lg:block">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-amber-400/10 px-3 py-1.5 text-[13px] font-semibold text-amber-300 ring-1 ring-amber-400/30"><ShieldCheck size={15} />Platform control centre</div>
          <h1 className="text-[44px] font-extrabold leading-[1.1] tracking-tight">Run every newspaper<br /><span className="bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400 bg-clip-text text-transparent">from one place</span></h1>
          <div className="mt-8 grid max-w-sm gap-3">
            {[[Building2, 'Newspapers', 'Create admin accounts, activate or deactivate them'], [CreditCard, 'Subscription plans', 'Prices, durations and limits for stories, pages, storage'], [Server, 'Platform email', 'SMTP for welcome mails, reminders and password resets']].map(([I, t, d]) => (
              <div key={t} className="flex gap-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-white/10">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950"><I size={18} /></div>
                <div><div className="text-[14.5px] font-semibold">{t}</div><div className="text-[13px] text-slate-400">{d}</div></div>
              </div>
            ))}
          </div>
        </div>
        <form onSubmit={submit} className="mx-auto w-full max-w-md rounded-3xl bg-slate-900/80 p-8 shadow-2xl ring-1 ring-white/10 backdrop-blur-xl sm:p-10">
          <div className="mb-7 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 shadow-lg shadow-amber-500/30"><ShieldCheck size={26} /></div>
            <div><h2 className="text-2xl font-extrabold text-white">Super Admin</h2><p className="text-[14px] text-slate-400">Restricted area — platform owner only</p></div>
          </div>
          <div className="space-y-4">
            <div><label className="mb-1 block text-[13px] font-semibold text-slate-300">Email</label>
              <div className="relative"><Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-400/80" />
                <input className={inputCls} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="owner@example.com" autoComplete="username" /></div></div>
            <div><label className="mb-1 block text-[13px] font-semibold text-slate-300">Password</label>
              <div className="relative"><Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-400/80" />
                <input className={`${inputCls} pr-11`} type={show ? 'text' : 'password'} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-amber-300">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></div>
          </div>
          {reset && <div className="mt-2 text-right"><Link to="/superadmin/forgot" className="text-[13.5px] font-semibold text-amber-300 hover:underline">Forgot password?</Link></div>}
          {error && <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-[14px] text-red-300">{error}</div>}
          <button disabled={busy} className="group mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 py-3.5 text-[16px] font-bold text-slate-950 shadow-xl shadow-orange-600/30 transition hover:brightness-110 disabled:opacity-60">
            {busy && <Spinner size={18} />}Sign in to the control centre{!busy && <ArrowRight size={18} className="transition group-hover:translate-x-1" />}
          </button>
          <p className="mt-5 text-center text-[13px] text-slate-500">Newspaper team? <Link to="/login" className="font-semibold text-slate-300 hover:text-white">Use the normal sign-in</Link></p>
        </form>
      </div>
    </div>
  );
}
