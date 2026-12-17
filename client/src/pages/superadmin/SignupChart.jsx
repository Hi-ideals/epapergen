// Smooth gradient area chart of new newspapers per month (last 6 months, empty months included).
import { useMemo, useState } from 'react';

const W = 360;
const H = 200;
const PAD = { l: 26, r: 14, t: 30, b: 30 };

function lastMonths(n) {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

/** smooth curve through the points (monotone cubic, never overshoots below 0) */
function smoothPath(pts) {
  if (pts.length < 2) return '';
  const n = pts.length;
  const dx = pts.slice(1).map((p, i) => p.x - pts[i].x);
  const m = pts.slice(1).map((p, i) => (p.y - pts[i].y) / dx[i]);
  const t = pts.map((_, i) => {
    if (i === 0) return m[0];
    if (i === n - 1) return m[n - 2];
    return m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  });
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i].x + h},${pts[i].y + t[i] * h} ${pts[i + 1].x - h},${pts[i + 1].y - t[i + 1] * h} ${pts[i + 1].x},${pts[i + 1].y}`;
  }
  return d;
}

export default function SignupChart({ signups }) {
  const [hover, setHover] = useState(null);
  const data = useMemo(() => {
    const by = Object.fromEntries((signups || []).map((s) => [s.month, s.count]));
    return lastMonths(6).map((m) => ({ month: m, count: by[m] || 0, label: new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' }) }));
  }, [signups]);
  const max = Math.max(1, ...data.map((d) => d.count));
  const top = Math.ceil(max * 1.15) || 1;
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const pts = data.map((d, i) => ({ ...d, x: PAD.l + (iw * i) / (data.length - 1), y: PAD.t + ih - (d.count / top) * ih }));
  const line = smoothPath(pts);
  const area = `${line} L${pts[pts.length - 1].x},${PAD.t + ih} L${pts[0].x},${PAD.t + ih} Z`;
  const total = data.reduce((s, d) => s + d.count, 0);
  const ticks = [0, Math.round(top / 2), top].filter((v, i, a) => a.indexOf(v) === i);

  return (
    <div>
      <div className="mb-1 flex items-baseline gap-2">
        <span className="bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-orange-500 bg-clip-text text-[30px] font-extrabold leading-none text-transparent">{total}</span>
        <span className="text-[13.5px] text-slate-600">new in 6 months</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="sg-line" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="#6366f1" /><stop offset=".55" stopColor="#d946ef" /><stop offset="1" stopColor="#f97316" />
          </linearGradient>
          <linearGradient id="sg-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#d946ef" stopOpacity=".38" /><stop offset=".6" stopColor="#818cf8" stopOpacity=".12" /><stop offset="1" stopColor="#818cf8" stopOpacity="0" />
          </linearGradient>
          <filter id="sg-glow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {ticks.map((v) => {
          const y = PAD.t + ih - (v / top) * ih;
          return (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} stroke="#e0e7ff" strokeDasharray={v ? '4 5' : ''} />
              <text x={PAD.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#475569">{v}</text>
            </g>
          );
        })}
        <path d={area} fill="url(#sg-area)" className="animate-fade-in" style={{ animationDuration: '1.2s' }} />
        <path d={line} fill="none" stroke="url(#sg-line)" strokeWidth="4" strokeLinecap="round" filter="url(#sg-glow)"
          pathLength="1" strokeDasharray="1" strokeDashoffset="1" style={{ animation: 'sg-draw 1.4s cubic-bezier(.2,.7,.2,1) forwards' }} />
        {pts.map((p, i) => (
          <g key={p.month} onMouseEnter={() => setHover(i)} style={{ cursor: 'pointer' }}>
            <rect x={p.x - iw / 12} y={PAD.t} width={iw / 6} height={ih + 4} fill="transparent" />
            {hover === i && <line x1={p.x} x2={p.x} y1={PAD.t} y2={PAD.t + ih} stroke="#c4b5fd" strokeDasharray="3 4" />}
            <circle cx={p.x} cy={p.y} r={hover === i ? 8 : 5.5} fill="#fff" stroke={i < 2 ? '#6366f1' : i < 4 ? '#d946ef' : '#f97316'} strokeWidth="3"
              style={{ transition: 'r .2s', animation: `fade-in .4s ease ${0.6 + i * 0.12}s both` }} />
            {p.count > 0 && hover !== i && (
              <text x={p.x} y={p.y - 13} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#4338ca" style={{ animation: `fade-in .4s ease ${0.8 + i * 0.12}s both` }}>{p.count}</text>
            )}
            <text x={p.x} y={H - 8} textAnchor="middle" fontSize="12" fill={hover === i ? '#4338ca' : '#334155'} fontWeight={hover === i ? '700' : '500'}>{p.label}</text>
          </g>
        ))}
        {hover != null && (() => {
          const p = pts[hover];
          const bx = Math.min(Math.max(p.x - 62, 4), W - 128);
          const by = Math.max(p.y - 62, 0);
          return (
            <g pointerEvents="none" className="animate-fade-in">
              <rect x={bx} y={by} width="124" height="38" rx="10" fill="#1e1b4b" opacity=".92" />
              <text x={bx + 62} y={by + 16} textAnchor="middle" fontSize="11" fill="#c7d2fe">{new Date(`${p.month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</text>
              <text x={bx + 62} y={by + 31} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#fff">{p.count} newspaper{p.count === 1 ? '' : 's'}</text>
            </g>
          );
        })()}
      </svg>
    </div>
  );
}
