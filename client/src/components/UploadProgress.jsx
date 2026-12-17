export default function UploadProgress({ progress }) {
  if (!progress) return null;
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <div className="rounded-lg bg-indigo-50 p-2.5 ring-1 ring-indigo-100">
      <div className="mb-1 flex justify-between text-[12.5px] font-semibold text-indigo-900">
        <span>Uploading {progress.done} / {progress.total}</span><span>{pct}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-indigo-100">
        <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
      {progress.name && <div className="mt-1 truncate text-[11.5px] text-indigo-700/70">{progress.name}</div>}
    </div>
  );
}
