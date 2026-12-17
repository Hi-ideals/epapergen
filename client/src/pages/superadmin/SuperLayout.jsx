// Super admin console frame: sidebar + routed pages.
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Building2, CreditCard, Mail, Settings, Activity, LogOut, ShieldCheck, UserCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../stores/auth';
import ChangePassword from './ChangePassword';

const NAV = [
  ['/superadmin', 'Dashboard', LayoutDashboard, true],
  ['/superadmin/newspapers', 'Newspapers', Building2],
  ['/superadmin/plans', 'Plans', CreditCard],
  ['/superadmin/email', 'Email (SMTP)', Mail],
  ['/superadmin/settings', 'Settings', Settings],
  ['/superadmin/activity', 'Activity', Activity],
];

/** Colour schemes of the console (kept per browser). */
export const SA_THEMES = [
  ['royal', 'Royal Purple', ['#7c3aed', '#c026d3', '#ec4899']],
  ['ruby', 'Ruby & Gold', ['#be123c', '#e11d48', '#f59e0b']],
  ['sapphire', 'Midnight Sapphire', ['#1d4ed8', '#6366f1', '#06b6d4']],
  ['sunset', 'Sunset', ['#4f46e5', '#db2777', '#f97316']],
];
const THEME_KEY = 'epaper_sa_theme';
const listeners = new Set();
export function useSaTheme() {
  const read = () => { try { const t = localStorage.getItem(THEME_KEY); return SA_THEMES.some(([k]) => k === t) ? t : 'royal'; } catch { return 'royal'; } };
  const [theme, set] = useState(read);
  useEffect(() => { const f = (t) => set(t); listeners.add(f); return () => listeners.delete(f); }, []);
  const setTheme = (t) => { try { localStorage.setItem(THEME_KEY, t); } catch { /* private mode */ } listeners.forEach((f) => f(t)); };
  return [theme, setTheme];
}

function ThemeDots({ theme, setTheme }) {
  return (
    <div className="mt-3 flex items-center justify-between rounded-xl bg-black/20 px-2.5 py-2">
      <span className="text-[12px] text-slate-400">Colours</span>
      <div className="flex gap-1.5">
        {SA_THEMES.map(([k, label, c]) => (
          <button key={k} title={label} onClick={() => setTheme(k)}
            className={`h-6 w-6 rounded-full transition hover:scale-110 ${theme === k ? 'ring-2 ring-white ring-offset-2 ring-offset-black/40' : 'opacity-80'}`}
            style={{ background: `linear-gradient(135deg, ${c[0]}, ${c[1]} 55%, ${c[2]})` }} />
        ))}
      </div>
    </div>
  );
}

export default function SuperLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [pw, setPw] = useState(false);
  const [theme, setTheme] = useSaTheme();
  return (
    <div className={`sa-theme sa-theme-${theme} flex h-full`}>
      <aside className="sa-sidebar relative flex w-[270px] shrink-0 flex-col overflow-hidden text-slate-300">
        {/* soft moving colour blobs behind the menu */}
        <div className="pointer-events-none absolute -left-20 top-24 h-64 w-64 rounded-full sa-blob-1 blur-3xl animate-blob" />
        <div className="pointer-events-none absolute -right-24 bottom-40 h-72 w-72 rounded-full sa-blob-2 blur-3xl animate-blob [animation-delay:-5s]" />
        <div className="pointer-events-none absolute bottom-0 left-10 h-56 w-56 rounded-full sa-blob-3 blur-3xl animate-blob [animation-delay:-9s]" />
        <div className="relative flex items-center gap-3 px-5 py-6">
          <div className="sa-glow sa-accent-grad flex h-12 w-12 items-center justify-center rounded-2xl"><ShieldCheck size={24} /></div>
          <div><div className="sa-accent-text text-[17.5px] font-extrabold">Super Admin</div><div className="text-[12.5px] text-slate-400">Platform control centre</div></div>
        </div>
        <nav className="stagger relative flex-1 space-y-1.5 px-4">
          {NAV.map(([to, label, I, end]) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `sa-nav-item group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[15.5px] font-semibold ${isActive ? 'active sa-nav-active' : 'text-slate-300 hover:bg-white/[0.07] hover:text-white'}`}>
              {({ isActive }) => (
                <>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${isActive ? 'sa-accent-grad shadow-md' : 'bg-white/[0.06] text-slate-300 group-hover:bg-white/10 sa-icon-hover'}`}><I size={18} /></span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="relative m-4 rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-white/10 backdrop-blur">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-400 to-fuchsia-500 text-[15px] font-bold text-white">{(user?.name || 'S').slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0"><div className="truncate text-[14.5px] font-semibold text-white">{user?.name}</div><div className="truncate text-[12px] text-slate-400">{user?.email}</div></div>
          </div>
          <ThemeDots theme={theme} setTheme={setTheme} />
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            <button onClick={() => setPw(true)} className="flex items-center justify-center gap-1 rounded-xl bg-white/[0.07] py-2 text-[13px] transition hover:bg-white/15 hover:text-white"><UserCog size={14} />My account</button>
            <button onClick={() => { logout(); nav('/superadmin/login'); }} className="flex items-center justify-center gap-1 rounded-xl bg-white/[0.07] py-2 text-[13px] transition hover:bg-rose-500/25 hover:text-rose-200"><LogOut size={14} />Sign out</button>
          </div>
        </div>
      </aside>
      <main className="sa-bg scroll-thin min-w-0 flex-1 overflow-y-auto"><div key={loc.pathname} className="animate-fade-in"><Outlet /></div></main>
      {pw && <ChangePassword onClose={() => setPw(false)} />}
    </div>
  );
}

/** Page heading used by all console pages. */
export function PageHead({ title, subtitle, children }) {
  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-end justify-between gap-3 border-b border-indigo-100/80 bg-white/70 px-8 py-6 backdrop-blur-xl">
      <div>
        <h1 className="sa-title text-[30px] font-extrabold leading-tight tracking-tight">{title}</h1>
        <div className="grow-x mt-1.5 h-1 w-20 rounded-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-pink-400" />
        {subtitle && <p className="mt-2 text-[15px] text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

/** Number that counts up when it first appears. */
export function CountUp({ value, format = (n) => n.toLocaleString('en-IN'), duration = 900 }) {
  const target = Number(value) || 0;
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf; const start = performance.now();
    const step = (t) => { const k = Math.min(1, (t - start) / duration); setN(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return <>{format(n)}</>;
}

export const money = (v, cur = 'INR') => {
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(Number(v) || 0); } catch { return `${cur} ${v}`; }
};
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const daysLeft = (d) => (d ? Math.ceil((new Date(d) - Date.now()) / 86400000) : null);
