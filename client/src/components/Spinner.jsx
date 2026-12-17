import { Loader2 } from 'lucide-react';
export default function Spinner({ size = 18, className = '' }) {
  return <Loader2 size={size} className={`animate-spin ${className}`} />;
}
export function FullPageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex h-full items-center justify-center gap-3 text-slate-500">
      <Spinner size={22} /> {label}
    </div>
  );
}
