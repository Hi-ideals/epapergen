import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Save, Undo2, Redo2, Wand2, Eye, ZoomIn, ZoomOut, Maximize, FileDown, Download, Expand, Grid3x3, Magnet, Settings2, Loader2, CheckCircle2, CircleDot,
} from 'lucide-react';
import { useEditor } from '../stores/editor';
import { useAdminTheme, ThemePicker } from '../lib/adminTheme';

export default function TopToolbar({ onGenerate, onPreview, onExport, onDownload, onFit, onSettings, busy }) {
  const nav = useNavigate();
  const [theme, setTheme] = useAdminTheme();
  const { projectName, setProjectName, save, saving, dirty, lastSaved, undo, redo, past, future, zoom, setZoom, settings, updateSettings } = useEditor();
  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.();
  };
  const Sep = () => <div className="mx-1 h-6 w-px bg-white/15" />;
  return (
    <div className="relative z-10 flex h-14 shrink-0 items-center gap-1 bg-gradient-to-r from-navy-950 via-indigo-950 to-violet-950 px-2 text-white shadow-lg shadow-indigo-950/30">
      <button className="tb-btn" title="Back to projects" onClick={async () => { if (dirty) await save({ silent: true }); nav('/'); }}><ArrowLeft size={16} /></button>
      <input
        className="w-60 rounded-lg bg-transparent px-2 py-1.5 text-[15px] font-semibold text-white outline-none transition hover:bg-white/10 focus:bg-white/15"
        value={projectName} onChange={(e) => setProjectName(e.target.value)} title="Project name"
      />
      <div className="flex w-32 items-center gap-1 text-[12.5px] text-indigo-200/80">
        {saving ? <><Loader2 size={12} className="animate-spin" />Saving…</> : dirty ? <><CircleDot size={12} className="text-amber-400" />Unsaved</> : <><CheckCircle2 size={12} className="text-green-400" />Saved {lastSaved ? lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</>}
      </div>
      <Sep />
      <button className="tb-btn" title="Save design (Ctrl+S)" onClick={() => save()} disabled={saving}><Save size={16} />Save</button>
      <button className="tb-btn" title="Undo (Ctrl+Z)" onClick={undo} disabled={!past.length}><Undo2 size={16} /></button>
      <button className="tb-btn" title="Redo (Ctrl+Y)" onClick={redo} disabled={!future.length}><Redo2 size={16} /></button>
      <Sep />
      <button className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 px-4 text-[13.5px] font-bold tracking-wide text-white shadow-lg shadow-blue-600/40 ring-1 ring-white/20 transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60" onClick={onGenerate} disabled={busy}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}AUTO GENERATE
      </button>
      <button className="tb-btn" title="Preview all pages" onClick={onPreview}><Eye size={16} />Preview</button>
      <Sep />
      <button className="tb-btn" title="Zoom out (Ctrl+-)" onClick={() => setZoom(zoom / 1.2)}><ZoomOut size={16} /></button>
      <button className="tb-btn w-14 justify-center" title="Reset to 100%" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
      <button className="tb-btn" title="Zoom in (Ctrl+=)" onClick={() => setZoom(zoom * 1.2)}><ZoomIn size={16} /></button>
      <button className="tb-btn" title="Fit to screen (Ctrl+0)" onClick={onFit}><Maximize size={16} />Fit</button>
      <Sep />
      <button className={`tb-btn ${settings.showGrid ? 'bg-white/15 text-white' : ''}`} title="Toggle grid & guides (G)" onClick={() => updateSettings({ showGrid: !settings.showGrid })}><Grid3x3 size={16} /></button>
      <button className={`tb-btn ${settings.snapToGrid ? 'bg-white/15 text-white' : ''}`} title="Snap to grid" onClick={() => updateSettings({ snapToGrid: !settings.snapToGrid })}><Magnet size={16} /></button>
      <button className="tb-btn" title="Page settings" onClick={onSettings}><Settings2 size={16} />Page</button>
      <div className="flex-1" />
      <button className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-3 text-[13.5px] font-semibold text-white shadow-md shadow-emerald-700/30 transition hover:brightness-110" title="Export print-ready PDF" onClick={onExport}><FileDown size={16} />Export PDF</button>
      <button className="tb-btn" title="Download current page as 300 DPI PNG" onClick={onDownload}><Download size={16} />Download</button>
      <ThemePicker theme={theme} setTheme={setTheme} compact />
      <button className="tb-btn" title="Full screen (F11)" onClick={fullscreen}><Expand size={16} /></button>
    </div>
  );
}
