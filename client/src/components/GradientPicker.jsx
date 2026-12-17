import { useEffect, useState } from 'react';
import { Plus, X, RotateCw } from 'lucide-react';
import { GRADIENT_PRESETS, cssGradient, hasGradient } from '@shared/elements.js';

const ANGLES = [[0, '↑'], [45, '↗'], [90, '→'], [135, '↘'], [180, '↓'], [225, '↙'], [270, '←'], [315, '↖']];
const SOLIDS = ['#ffffff', '#f8f5ee', '#fbeee4', '#f1f5f9', '#fef3c7', '#dbeafe', '#dcfce7', '#fce7f3', '#111827', '#0f1b33', '#b91c1c', '#1d4ed8'];

/**
 * Solid / gradient fill editor.
 * value: { color: '#hex' | '', gradient: { colors: [...], angle } | null }
 * onChange(nextValue, coalesceKey)
 */
export default function GradientPicker({ value, onChange, allowNone = false, compact = false }) {
  const grad = value.gradient;
  const isGrad = hasGradient(grad);
  const [mode, setMode] = useState(isGrad ? 'gradient' : 'solid');
  // follow changes made elsewhere (other panel, undo/redo, another element selected)
  useEffect(() => { setMode(isGrad ? 'gradient' : 'solid'); }, [isGrad]);
  const g = hasGradient(grad) ? grad : { colors: [value.color && value.color !== '' ? value.color : '#2563eb', '#9333ea'], angle: 135 };

  const setGrad = (patch, key = 'grad') => onChange({ ...value, gradient: { ...g, ...patch } }, key);
  const setStop = (i, c) => setGrad({ colors: g.colors.map((x, j) => (j === i ? c : x)) }, `stop${i}`);
  const switchMode = (m) => {
    setMode(m);
    if (m === 'solid') onChange({ ...value, gradient: null });
    else onChange({ ...value, gradient: g });
  };

  return (
    <div className="space-y-2">
      <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
        {['solid', 'gradient'].map((m) => (
          <button key={m} type="button" onClick={() => switchMode(m)}
            className={`flex-1 rounded-md py-1.5 capitalize transition ${mode === m ? 'bg-white text-indigo-700 shadow' : 'text-slate-500 hover:text-slate-700'}`}>
            {m}
          </button>
        ))}
      </div>

      {mode === 'solid' ? (
        <>
          <div className="flex items-center gap-1.5">
            <input type="color" className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-slate-300" value={/^#[0-9a-f]{6}$/i.test(value.color || '') ? value.color : '#ffffff'} onChange={(e) => onChange({ ...value, color: e.target.value, gradient: null }, 'solid')} />
            <input className="input-sm" value={value.color || ''} placeholder={allowNone ? 'none' : '#ffffff'} onChange={(e) => onChange({ ...value, color: e.target.value, gradient: null }, 'solid')} />
            {allowNone && value.color && <button type="button" title="No fill" className="rounded p-1 text-slate-400 hover:text-red-600" onClick={() => onChange({ ...value, color: '', gradient: null })}><X size={15} /></button>}
          </div>
          {!compact && (
            <div className="grid grid-cols-6 gap-1.5">
              {SOLIDS.map((c) => (
                <button key={c} type="button" title={c} onClick={() => onChange({ ...value, color: c, gradient: null })}
                  className={`h-7 rounded-md border ${value.color === c ? 'ring-2 ring-indigo-500 ring-offset-1' : 'border-slate-200'}`} style={{ background: c }} />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="h-10 rounded-lg border border-slate-200 shadow-inner" style={{ background: cssGradient(g) }} />
          <div className="space-y-1.5">
            {g.colors.map((c, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <span className="w-10 text-[11.5px] font-semibold text-slate-500">{i === 0 ? 'Start' : i === g.colors.length - 1 ? 'End' : 'Middle'}</span>
                <input type="color" className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-slate-300" value={/^#[0-9a-f]{6}$/i.test(c) ? c : '#ffffff'} onChange={(e) => setStop(i, e.target.value)} />
                <input className="input-sm" value={c} onChange={(e) => setStop(i, e.target.value)} />
                {g.colors.length > 2 && <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => setGrad({ colors: g.colors.filter((_, j) => j !== i) })}><X size={14} /></button>}
              </div>
            ))}
            {g.colors.length < 4 && (
              <button type="button" className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline" onClick={() => setGrad({ colors: [...g.colors.slice(0, -1), '#ffffff', g.colors[g.colors.length - 1]] })}>
                <Plus size={13} />Add colour stop
              </button>
            )}
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between text-[11.5px] font-semibold text-slate-500">
              <span className="flex items-center gap-1"><RotateCw size={12} />Angle</span><span>{g.angle ?? 90}°</span>
            </div>
            <input type="range" min={0} max={360} step={5} value={g.angle ?? 90} onChange={(e) => setGrad({ angle: Number(e.target.value) }, 'angle')} className="w-full accent-indigo-600" />
            <div className="mt-1 grid grid-cols-8 gap-1">
              {ANGLES.map(([a, ch]) => (
                <button key={a} type="button" onClick={() => setGrad({ angle: a })} className={`rounded py-0.5 text-sm ${Number(g.angle) === a ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{ch}</button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 text-[11.5px] font-semibold text-slate-500">Presets</div>
            <div className="grid grid-cols-4 gap-1.5">
              {GRADIENT_PRESETS.map((p) => (
                <button key={p.name} type="button" title={p.name} onClick={() => onChange({ ...value, gradient: { colors: [...p.colors], angle: p.angle } })}
                  className="h-8 rounded-md border border-white shadow-sm ring-1 ring-slate-200 transition hover:scale-105" style={{ background: cssGradient(p) }} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
