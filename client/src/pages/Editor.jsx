import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useEditor } from '../stores/editor';
import { toast } from '../stores/ui';
import { errorMessage } from '../api/client';
import { fontsReady } from '../lib/measure';
import { FullPageLoader } from '../components/Spinner';
import { computeGeometry } from '@shared/pageSizes.js';
import TopToolbar from '../editor/TopToolbar';
import LeftSidebar from '../editor/LeftSidebar';
import PageStrip from '../editor/PageStrip';
import Workspace, { PAD } from '../editor/Workspace';
import HeaderEditBar from '../editor/HeaderEditBar';
import { useAdminTheme, adminThemeClass } from '../lib/adminTheme';
import PropertiesPanel from '../editor/PropertiesPanel';
import GenerateDialog from '../editor/dialogs/GenerateDialog';
import PageSettingsDialog from '../editor/dialogs/PageSettingsDialog';
import ExportDialog, { runExport } from '../editor/dialogs/ExportDialog';
import PreviewModal from '../editor/dialogs/PreviewModal';

const isTyping = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;

export default function Editor() {
  const { projectId } = useParams();
  const { load, loading, loadError, pages, current, settings, headerEdit } = useEditor();
  const [adminTheme] = useAdminTheme();
  const [fontsOk, setFontsOk] = useState(false);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const wsRef = useRef(null);

  useEffect(() => { load(Number(projectId)); }, [projectId, load]);
  useEffect(() => { fontsReady().then(() => setFontsOk(true)); }, []);

  const fit = useCallback(() => {
    const el = wsRef.current;
    if (!el) return;
    const g = computeGeometry(useEditor.getState().settings);
    const z = Math.min((el.clientWidth - 24) / (g.pageW + PAD * 2), (el.clientHeight - 24) / (g.pageH + PAD * 2));
    useEditor.getState().setZoom(z);
    el.scrollTo({ left: 0, top: 0 });
  }, []);

  // fit once after load
  const fitted = useRef(false);
  useEffect(() => {
    if (!loading && fontsOk && !fitted.current) { fitted.current = true; setTimeout(fit, 30); }
  }, [loading, fontsOk, fit]);

  // warn on unload with unsaved changes
  useEffect(() => {
    const h = (e) => { if (useEditor.getState().dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, []);

  const download = async () => {
    setBusy(true);
    const id = toast.info('Rendering 300 DPI PNG of the current page…');
    try {
      await runExport({ format: 'png', pageIds: [useEditor.getState().current], dpi: 300 });
      toast.success('PNG downloaded');
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); void id; }
  };

  // ---------------------------------------------------------------- shortcuts ----------
  useEffect(() => {
    const onKey = (e) => {
      const st = useEditor.getState();
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 's') { e.preventDefault(); st.save(); return; }
      if (dialog || st.editingTextId || isTyping(e)) return;
      if (mod && k === 'z' && !e.shiftKey) { e.preventDefault(); st.undo(); }
      else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); st.redo(); }
      else if (mod && k === 'c') { e.preventDefault(); st.copySelected(); }
      else if (mod && k === 'x') { e.preventDefault(); st.copySelected(true); }
      else if (mod && k === 'v') { e.preventDefault(); st.paste(); }
      else if (mod && k === 'd') { e.preventDefault(); st.duplicateSelected(); }
      else if (mod && k === 'a') { e.preventDefault(); st.selectAll(); }
      else if (mod && k === 'l') { e.preventDefault(); st.toggleLock(); }
      else if (mod && k === 'g') { e.preventDefault(); st.selectArticleGroup(); }
      else if (mod && e.key === ']') { e.preventDefault(); st.reorderSelected(e.shiftKey ? 'front' : 'forward'); }
      else if (mod && e.key === '[') { e.preventDefault(); st.reorderSelected(e.shiftKey ? 'back' : 'backward'); }
      else if (mod && (e.key === '=' || e.key === '+')) { e.preventDefault(); st.setZoom(st.zoom * 1.2); }
      else if (mod && e.key === '-') { e.preventDefault(); st.setZoom(st.zoom / 1.2); }
      else if (mod && e.key === '0') { e.preventDefault(); fit(); }
      else if (mod && e.key === 'Enter') { e.preventDefault(); setDialog({ type: 'generate' }); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { if (st.selected.length) { e.preventDefault(); st.deleteSelected(); } }
      else if (e.key === 'Escape') st.select([]);
      else if (e.key === 'Enter' && st.selected.length === 1) {
        const el = st.pages[st.current].elements.find((x) => x.id === st.selected[0]);
        if (el?.type === 'text' && !el.locked) { e.preventDefault(); st.setEditingText(el.id); }
      } else if (e.key.startsWith('Arrow')) {
        if (!st.selected.length) {
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') st.setCurrent(st.current + 1);
          else st.setCurrent(st.current - 1);
          return;
        }
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1;
        st.nudge(e.key === 'ArrowLeft' ? -d : e.key === 'ArrowRight' ? d : 0, e.key === 'ArrowUp' ? -d : e.key === 'ArrowDown' ? d : 0);
      } else if (k === 'g' && !mod) st.updateSettings({ showGrid: !st.settings.showGrid });
      else if (e.key === 'PageDown') st.setCurrent(st.current + 1);
      else if (e.key === 'PageUp') st.setCurrent(st.current - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, fit]);

  if (loadError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-600">
        <p>Could not open this project: {loadError}</p>
        <Link className="btn-primary" to="/">Back to projects</Link>
      </div>
    );
  }
  if (loading || !fontsOk) return <FullPageLoader label={loading ? 'Loading project…' : 'Loading Kannada, Hindi and English fonts…'} />;

  return (
    <div className={`${adminThemeClass(adminTheme)} flex h-full flex-col overflow-hidden`}>
      <TopToolbar
        busy={busy}
        onGenerate={() => setDialog({ type: 'generate' })}
        onPreview={() => setDialog({ type: 'preview' })}
        onExport={() => setDialog({ type: 'export' })}
        onDownload={download}
        onFit={fit}
        onSettings={() => setDialog({ type: 'settings' })}
      />
      <div className="flex min-h-0 flex-1">
        <LeftSidebar onGenerate={(initial) => setDialog({ type: 'generate', initial })} />
        <PageStrip />
        <div className="relative min-w-0 flex-1">
          <Workspace containerRef={wsRef} />
          {headerEdit && <HeaderEditBar onDone={() => setTimeout(fit, 30)} />}
          <div className="pointer-events-none absolute bottom-2 left-3 rounded bg-white/80 px-2 py-0.5 text-[12.5px] text-slate-600 shadow">
            Page {current + 1} / {pages.length} · {settings.pageSize === 'CUSTOM' ? `${settings.customWidth}×${settings.customHeight}mm` : settings.pageSize} · {settings.columns} cols
          </div>
        </div>
        <PropertiesPanel />
      </div>
      {dialog?.type === 'generate' && <GenerateDialog initial={dialog.initial} onClose={() => { setDialog(null); setTimeout(fit, 30); }} />}
      {dialog?.type === 'settings' && <PageSettingsDialog onClose={() => setDialog(null)} />}
      {dialog?.type === 'export' && <ExportDialog onClose={() => setDialog(null)} />}
      {dialog?.type === 'preview' && <PreviewModal onClose={() => setDialog(null)} />}
    </div>
  );
}
