// Colour schemes of the newspaper admin side (dashboard + editor), kept per browser.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Palette } from 'lucide-react';

export const ADMIN_THEMES = [
  ['ocean', 'Ocean Teal', ['#0d9488', '#0891b2', '#0284c7']],
  ['royal', 'Royal Purple', ['#7c3aed', '#9333ea', '#db2777']],
  ['sunset', 'Sunset Orange', ['#ea580c', '#e11d48', '#d97706']],
  ['midnight', 'Midnight Blue', ['#2563eb', '#4f46e5', '#0ea5e9']],
  ['rose', 'Rose Pink', ['#db2777', '#e11d48', '#a855f7']],
  ['forest', 'Forest Green', ['#16a34a', '#059669', '#65a30d']],
];
const KEY = 'epaper_admin_theme';
const listeners = new Set();
const read = () => { try { const t = localStorage.getItem(KEY); return ADMIN_THEMES.some(([k]) => k === t) ? t : 'ocean'; } catch { return 'ocean'; } };

export function useAdminTheme() {
  const [theme, set] = useState(read);
  useEffect(() => { listeners.add(set); return () => listeners.delete(set); }, []);
  const setTheme = (t) => { try { localStorage.setItem(KEY, t); } catch { /* private mode */ } listeners.forEach((f) => f(t)); };
  return [theme, setTheme];
}

/** Class names for the page root. */
export const adminThemeClass = (theme) => `theme-admin ad-theme-${theme}`;

/** Palette button with a drop-down of the schemes (for dark top bars). */
export function ThemePicker({ theme, setTheme, compact = false }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    // the menu is drawn on top of the whole page (portal), positioned under the button
    const place = () => { const r = btn.current?.getBoundingClientRect(); if (r) setPos({ top: r.bottom + 8, right: window.innerWidth - r.right }); };
    place();
    const close = () => setOpen(false);
    window.addEventListener('mousedown', close);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [open]);
  const cur = ADMIN_THEMES.find(([k]) => k === theme) || ADMIN_THEMES[0];
  return (
    <div className="relative" onMouseDown={(e) => e.stopPropagation()}>
      <button ref={btn} type="button" title="Colour theme" onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-2 rounded-lg px-2.5 text-[13.5px] font-medium text-white/90 transition hover:bg-white/10 hover:text-white">
        <span className="h-5 w-5 rounded-full ring-2 ring-white/70" style={{ background: `linear-gradient(135deg, ${cur[2][0]}, ${cur[2][1]} 55%, ${cur[2][2]})` }} />
        {!compact && <><Palette size={15} />Theme</>}
      </button>
      {open && pos && createPortal(
        <div onMouseDown={(e) => e.stopPropagation()} style={{ position: 'fixed', top: pos.top, right: pos.right }}
          className="animate-pop-in z-[200] w-64 rounded-2xl bg-white p-2 text-slate-800 shadow-2xl ring-1 ring-slate-200">
          <div className="px-2 pb-1.5 pt-1 text-[12px] font-bold uppercase tracking-wider text-slate-500">Colour theme</div>
          {ADMIN_THEMES.map(([k, label, c]) => (
            <button key={k} type="button" onClick={() => { setTheme(k); setOpen(false); }}
              className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-[14px] font-semibold transition hover:bg-slate-100 ${theme === k ? 'bg-slate-100' : ''}`}>
              <span className="h-8 w-14 shrink-0 rounded-lg shadow-inner" style={{ background: `linear-gradient(135deg, ${c[0]}, ${c[1]} 55%, ${c[2]})` }} />
              <span className="flex-1">{label}</span>
              {theme === k && <span className="h-2.5 w-2.5 rounded-full" style={{ background: c[0] }} />}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}
