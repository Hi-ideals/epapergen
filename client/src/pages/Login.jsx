import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Newspaper, Mail, Lock, User, Eye, EyeOff, Wand2, Languages, FileDown, LayoutGrid, ArrowRight, Building2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../stores/auth';
import { api, errorMessage } from '../api/client';
import Spinner from '../components/Spinner';

const FEATURES = [
  { icon: Wand2, title: 'One-click AUTO GENERATE', text: 'Real text measurement, balanced columns and automatic pagination.' },
  { icon: Languages, title: 'ಕನ್ನಡ · हिन्दी · English', text: 'Full Unicode typesetting with embedded Indian-language fonts.' },
  { icon: LayoutGrid, title: '10 page + 10 header templates', text: 'Front page, sports, business, editorial, gallery and more.' },
  { icon: FileDown, title: 'Print-ready PDF', text: 'Vector text, 300 DPI images, bleed and crop marks.' },
];

function Field({ icon: Icon, children }) {
  return (
    <div className="relative">
      <Icon size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-400" />
      {children}
    </div>
  );
}

/** Decorative mini newspaper shown on the hero side. */
function PaperMock() {
  return (
    <div className="animate-float relative w-[300px] rounded-md bg-[#fdfbf5] p-4 text-slate-900 shadow-2xl shadow-indigo-950/60 ring-1 ring-black/5">
      <div className="flex justify-between text-[8px] font-bold text-slate-500"><span>Bengaluru Edition</span><span>₹ 5.00</span></div>
      <div className="my-1 border-t border-slate-800" />
      <div className="text-center text-[30px] leading-none" style={{ fontFamily: "'UnifrakturMaguntia', serif" }}>The Daily Chronicle</div>
      <div className="mt-1 border-t-2 border-slate-900" /><div className="mt-[2px] border-t border-slate-900" />
      <div className="mt-2 grid grid-cols-3 gap-2">
        <div className="col-span-2">
          <div className="text-[13px] font-bold leading-tight" style={{ fontFamily: "'Playfair Display', serif" }}>Metro Phase 3 Gets Green Signal</div>
          <div className="mt-1 h-16 rounded-sm bg-gradient-to-br from-orange-400 via-rose-500 to-indigo-800" />
          <div className="mt-1 space-y-[3px]">{[1, 0.95, 1, 0.9, 1, 0.7].map((w, i) => <div key={i} className="h-[3px] rounded bg-slate-300" style={{ width: `${w * 100}%` }} />)}</div>
        </div>
        <div>
          <div className="text-[10px] font-bold leading-tight" style={{ fontFamily: "'Noto Serif Kannada', serif" }}>ರಾಜ್ಯದಲ್ಲಿ ಉತ್ತಮ ಮುಂಗಾರು</div>
          <div className="mt-1 h-9 rounded-sm bg-gradient-to-br from-lime-400 to-green-700" />
          <div className="mt-1 space-y-[3px]">{[1, 0.9, 1, 0.8, 1, 0.95, 0.6].map((w, i) => <div key={i} className="h-[3px] rounded bg-slate-300" style={{ width: `${w * 100}%` }} />)}</div>
        </div>
      </div>
      <div className="mt-2 rounded-sm bg-gradient-to-r from-amber-200 to-rose-200 py-1.5 text-center text-[9px] font-bold text-rose-700">FESTIVAL SALE — UP TO 50% OFF</div>
    </div>
  );
}

export default function Login({ mode }) {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const isLogin = mode === 'login';
  const [form, setForm] = useState({ name: '', newspaper_name: '', email: isLogin ? 'admin@epaper.local' : '', password: isLogin ? 'Admin@123' : '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => {
    const m = sessionStorage.getItem('epaper_login_msg');
    sessionStorage.removeItem('epaper_login_msg');
    return m || '';
  });
  const [platform, setPlatform] = useState({ platformName: 'E-Paper Designer', allowSignup: true, passwordReset: false });
  useEffect(() => {
    api.get(`/auth/platform?host=${encodeURIComponent(location.hostname)}`).then((r) => {
      setPlatform(r.data);
      if (r.data.newspaper) setForm((f) => (f.email === 'admin@epaper.local' ? { ...f, email: '', password: '' } : f));
    }).catch(() => {});
  }, []);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (isLogin) await login(form.email, form.password, 'app');
      else await register({ name: form.name, newspaper_name: form.newspaper_name || undefined, email: form.email, password: form.password });
      nav(loc.state?.from || '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const inputCls = 'w-full rounded-xl border border-indigo-100 bg-white/90 py-3 pl-11 pr-3 text-[15px] text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-400/20';

  return (
    <div className="bg-animated relative flex min-h-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#0b1035] via-[#3b1d8f] to-[#0e7490] p-4">
      {/* animated colour blobs */}
      <div className="animate-blob pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-fuchsia-500/40 blur-3xl" />
      <div className="animate-blob pointer-events-none absolute -bottom-32 right-0 h-[480px] w-[480px] rounded-full bg-sky-400/35 blur-3xl [animation-delay:-5s]" />
      <div className="animate-blob pointer-events-none absolute left-1/3 top-1/2 h-[320px] w-[320px] rounded-full bg-amber-400/25 blur-3xl [animation-delay:-9s]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '22px 22px' }} />

      <div className="relative z-10 grid w-full max-w-6xl items-center gap-10 lg:grid-cols-2">
        {/* hero */}
        <div className="hidden text-white lg:block">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[13px] font-medium ring-1 ring-white/20 backdrop-blur">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Newspaper design studio
          </div>
          <h1 className="text-5xl font-extrabold leading-[1.1] tracking-tight">
            Design beautiful<br />
            <span className="bg-gradient-to-r from-amber-300 via-pink-300 to-sky-300 bg-clip-text text-transparent">newspapers</span> in minutes
          </h1>
          <p className="mt-4 max-w-md text-[17px] text-indigo-100/90">Add headlines, stories, photos and ads — then let the layout engine build print-ready pages for you.</p>
          <div className="mt-8 flex items-start gap-8">
            <div className="grid max-w-sm gap-3">
              {FEATURES.map((f) => (
                <div key={f.title} className="flex gap-3 rounded-xl bg-white/[0.07] p-3 ring-1 ring-white/10 backdrop-blur-sm">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-violet-500 shadow-lg"><f.icon size={18} /></div>
                  <div><div className="text-[14.5px] font-semibold">{f.title}</div><div className="text-[13px] text-indigo-100/75">{f.text}</div></div>
                </div>
              ))}
            </div>
            <div className="hidden pt-6 xl:block"><PaperMock /></div>
          </div>
        </div>

        {/* form card */}
        <div className="mx-auto w-full max-w-md">
          <form onSubmit={submit} className="rounded-3xl bg-white/85 p-8 shadow-2xl shadow-indigo-950/50 ring-1 ring-white/60 backdrop-blur-xl sm:p-10">
            <div className="mb-7 flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-600 to-fuchsia-600 text-white shadow-lg shadow-indigo-500/40"><Newspaper size={26} /></div>
              <div>
                <h2 className="bg-gradient-to-r from-indigo-700 to-fuchsia-600 bg-clip-text text-2xl font-extrabold text-transparent">{platform.newspaper?.name || platform.platformName}</h2>
                <p className="text-[14px] text-slate-500">{platform.newspaper ? 'E-paper studio — sign in' : isLogin ? 'Welcome back! Sign in to your newspaper' : 'Create your newspaper account'}</p>
              </div>
            </div>

            {platform.newspaper ? null : platform.allowSignup ? (
              <div className="mb-6 grid grid-cols-2 rounded-xl bg-indigo-50 p-1 text-[14.5px] font-semibold">
                <Link to="/login" className={`rounded-lg py-2 text-center transition ${isLogin ? 'bg-white text-indigo-700 shadow' : 'text-slate-500 hover:text-indigo-700'}`}>Sign in</Link>
                <Link to="/register" className={`rounded-lg py-2 text-center transition ${!isLogin ? 'bg-white text-indigo-700 shadow' : 'text-slate-500 hover:text-indigo-700'}`}>Register</Link>
              </div>
            ) : !isLogin ? (
              <div className="mb-6 rounded-xl bg-amber-50 p-3 text-[14px] text-amber-800 ring-1 ring-amber-200">New sign-ups are closed. Ask the platform administrator for an account. <Link to="/login" className="font-semibold underline">Sign in</Link></div>
            ) : null}

            <div className="space-y-4">
              {!isLogin && (
                <div><label className="label">Full name</label>
                  <Field icon={User}><input className={inputCls} value={form.name} onChange={set('name')} required minLength={2} placeholder="Your name" /></Field></div>
              )}
              {!isLogin && (
                <div><label className="label">Newspaper name</label>
                  <Field icon={Building2}><input className={inputCls} value={form.newspaper_name} onChange={set('newspaper_name')} placeholder="e.g. Kashi Putra" /></Field></div>
              )}
              <div><label className="label">Email address</label>
                <Field icon={Mail}><input className={inputCls} type="email" value={form.email} onChange={set('email')} required placeholder="you@example.com" /></Field></div>
              <div><label className="label">Password</label>
                <Field icon={Lock}>
                  <input className={`${inputCls} pr-11`} type={show ? 'text' : 'password'} value={form.password} onChange={set('password')} required minLength={isLogin ? 1 : 8} placeholder={isLogin ? 'Your password' : 'At least 8 characters'} />
                  <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-indigo-600">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
                </Field></div>
            </div>

            {isLogin && platform.passwordReset && (
              <div className="mt-2 text-right"><Link to="/forgot" className="text-[13.5px] font-semibold text-indigo-600 hover:underline">Forgot password?</Link></div>
            )}
            {error && <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-[14px] text-red-700">{error}</div>}

            <button className="group mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-fuchsia-600 py-3.5 text-[16px] font-bold text-white shadow-xl shadow-indigo-600/40 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60" disabled={busy || (!isLogin && !platform.allowSignup)}>
              {busy ? <Spinner size={18} /> : null}
              {isLogin ? 'Sign in' : 'Create account'}
              {!busy && <ArrowRight size={18} className="transition group-hover:translate-x-1" />}
            </button>

            {isLogin && !platform.newspaper && (
              <div className="mt-5 rounded-xl bg-gradient-to-r from-indigo-50 to-fuchsia-50 p-3 text-center text-[13px] text-slate-600 ring-1 ring-indigo-100">
                Demo account: <b className="text-indigo-700">admin@epaper.local</b> / <b className="text-indigo-700">Admin@123</b>
              </div>
            )}
          </form>
          <p className={`mt-5 text-center text-[13px] text-indigo-100/70 ${platform.newspaper ? 'hidden' : ''}`}>
            <Link to="/superadmin/login" className="inline-flex items-center gap-1 hover:text-white"><ShieldCheck size={14} />Platform owner? Super admin sign-in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
