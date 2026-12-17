import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ title, children, footer, onClose, width = 'max-w-2xl', bodyClass = 'p-5' }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose?.(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  return (
    <div className="animate-fade-in fixed inset-0 z-[90] flex items-center justify-center bg-indigo-950/50 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`animate-pop-in flex max-h-[92vh] w-full ${width} flex-col overflow-hidden rounded-3xl bg-white shadow-2xl shadow-indigo-900/30 ring-1 ring-indigo-900/10`}>
        <div className="bg-animated flex items-center justify-between bg-gradient-to-r from-indigo-700 via-fuchsia-600 to-orange-500 px-6 py-4">
          <h2 className="text-[18.5px] font-bold tracking-tight text-white drop-shadow-sm">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-indigo-100 transition hover:rotate-90 hover:bg-white/15 hover:text-white"><X size={19} /></button>
        </div>
        <div className={`scroll-thin flex-1 overflow-y-auto ${bodyClass}`}>{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-indigo-100 bg-gradient-to-r from-slate-50 to-indigo-50 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}
