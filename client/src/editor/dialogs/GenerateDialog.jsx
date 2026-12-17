import { useMemo, useState } from 'react';
import { Wand2, LayoutTemplate, MousePointer2 } from 'lucide-react';
import Modal from '../../components/Modal';
import Spinner from '../../components/Spinner';
import SettingsFields from './SettingsFields';
import { useEditor } from '../../stores/editor';
import { api, errorMessage } from '../../api/client';
import { toast, confirmDialog } from '../../stores/ui';
import { generateLayout } from '@shared/layoutEngine.js';
import { mergeSettings } from '@shared/pageSizes.js';
import { measurer, fontsReady } from '../../lib/measure';
import { PRIORITY_LABELS } from '../panels/HeadlinesPanel';

const MODES = [
  { id: 'auto', icon: Wand2, title: 'A. Automatic Layout', text: 'Measures every headline, photo and paragraph, arranges stories by priority on the column grid, balances columns, splits long stories with jump lines and creates pages as needed.' },
  { id: 'template', icon: LayoutTemplate, title: 'B. Template-Based', text: 'Fills the chosen template’s modular slots by priority (photos grow to fill slots); remaining stories flow automatically onto following pages.' },
  { id: 'custom', icon: MousePointer2, title: 'C. Custom Layout', text: 'Creates empty pages with masthead, headers, footers and page numbers. Place articles, photos and ads yourself by drag & drop.' },
];

export default function GenerateDialog({ initial = {}, onClose }) {
  const st = useEditor();
  const [mode, setMode] = useState(initial.mode || 'auto');
  const [templateId, setTemplateId] = useState(initial.templateId || st.templates.find((t) => t.slug === 'front-page')?.id || '');
  const [draft, setDraft] = useState(st.settings);
  const [articleIds, setArticleIds] = useState(st.articles.map((a) => a.id));
  const [includeAds, setIncludeAds] = useState(true);
  const [maxPages, setMaxPages] = useState(24);
  const [pageCount, setPageCount] = useState(4);
  const [frontPage, setFrontPage] = useState(true);
  const [onServer, setOnServer] = useState(false);
  const [busy, setBusy] = useState(false);
  const template = useMemo(() => st.templates.find((t) => t.id === Number(templateId)) || null, [templateId, st.templates]);

  const run = async () => {
    if (mode === 'template' && !template) return toast.warn('Choose a template');
    if (mode !== 'custom' && !articleIds.length && template?.config?.mode !== 'ads') return toast.warn('Select at least one article');
    const hasContent = st.pages.some((p) => p.elements.length);
    if (hasContent && !(await confirmDialog({ title: 'Replace current pages?', message: 'Auto Generate replaces all pages of this edition with a new layout. You can undo with Ctrl+Z.', confirmText: 'Generate' }))) return;
    setBusy(true);
    // remember how this edition was generated so a later header change can re-flow it the same way
    const lastGenerate = {
      mode, templateId: (mode === 'custom' ? null : template?.id) || null,
      articleIds: articleIds.length === st.articles.length ? null : articleIds,
      includeAds, options: { maxPages, pageCount, frontPage: mode === 'custom' ? frontPage : undefined },
    };
    const settings = mergeSettings({ ...draft, lastGenerate });
    const tpl = mode === 'auto' && template?.config?.mode === 'news' && template.config.slots?.length ? { ...template, config: { ...template.config } } : template;
    const options = { maxPages, includeAds, pageCount, frontPage: mode === 'custom' ? frontPage : undefined };
    try {
      let result;
      if (onServer) {
        const { data } = await api.post(`/projects/${st.projectId}/layout/generate`, {
          mode, template_id: tpl?.id || null, settings, article_ids: articleIds, include_ads: includeAds, options, apply: true,
        });
        st.replaceAllPages(data.pages, data.settings);
        useEditor.setState({ dirty: false });
        result = data;
      } else {
        await fontsReady();
        const t0 = performance.now();
        result = generateLayout({
          measurer, settings, mode,
          template: mode === 'custom' ? null : tpl && { id: tpl.id, slug: tpl.slug, config: tpl.config },
          articles: st.articles.filter((a) => articleIds.includes(a.id)),
          ads: includeAds ? st.ads : [], options,
        });
        result.report.ms = Math.round(performance.now() - t0);
        const pages = result.pages.map((p) => ({ name: p.name, is_front: p.isFront, background: p.background, elements: p.elements, template_slug: p.templateSlug, section: p.section || '' }));
        st.replaceAllPages(pages, result.settings);
        const { data } = await api.post(`/projects/${st.projectId}/layout/apply`, { pages, settings: result.settings, template_id: tpl?.id || null, mode, report: result.report });
        useEditor.setState((s) => ({ pages: s.pages.map((p, i) => ({ ...p, id: data.pages[i]?.id ?? p.id })), dirty: false, lastSaved: new Date() }));
      }
      const r = result.report;
      toast.success(`Generated ${r.pages} page(s): ${r.articlesPlaced} stories placed${r.continuations ? `, ${r.continuations} continued with jump lines` : ''}${r.adsPlaced ? `, ${r.adsPlaced} ads` : ''}${r.ms ? ` in ${r.ms} ms` : ''}.`);
      if (r.warnings?.length) toast.warn(r.warnings.join('\n'));
      onClose();
    } catch (e) {
      console.error(e);
      toast.error(`Generation failed: ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const toggleArticle = (id) => setArticleIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  return (
    <Modal title="AUTO GENERATE newspaper" onClose={onClose} width="max-w-6xl"
      footer={<>
        <label className="mr-auto flex items-center gap-2 text-xs text-slate-600" title="Runs the same engine in headless Chromium on the server">
          <input type="checkbox" checked={onServer} onChange={(e) => setOnServer(e.target.checked)} />Run on server (headless Chromium)
        </label>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary px-5" onClick={run} disabled={busy}>{busy ? <Spinner size={15} /> : <Wand2 size={15} />}Generate</button>
      </>}>
      <div className="grid grid-cols-5 gap-6">
        <div className="col-span-3 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {MODES.map((m) => (
              <button key={m.id} onClick={() => setMode(m.id)} className={`rounded-lg border-2 p-3 text-left ${mode === m.id ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}>
                <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-slate-800"><m.icon size={16} />{m.title}</div>
                <div className="text-[12.5px] leading-snug text-slate-500">{m.text}</div>
              </button>
            ))}
          </div>
          {mode !== 'custom' ? (
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2"><label className="label">{mode === 'template' ? 'Template *' : 'Style template (optional)'}</label>
                <select className="input" value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                  {mode === 'auto' && <option value="">Default newspaper style</option>}
                  {st.templates.map((t) => <option key={t.id} value={t.id}>{t.is_system ? '' : '★ '}{t.name}</option>)}
                </select>
                {template && <p className="mt-1 text-[12.5px] text-slate-500">{template.description}{template.config.columns ? ` Uses ${template.config.columns} columns.` : ''}</p>}
              </div>
              <div><label className="label">Max pages</label><input className="input" type="number" min={1} max={200} value={maxPages} onChange={(e) => setMaxPages(Number(e.target.value))} /></div>
            </div>
          ) : (
            <div className="flex items-end gap-4">
              <div><label className="label">Number of pages</label><input className="input w-28" type="number" min={1} max={64} value={pageCount} onChange={(e) => setPageCount(Number(e.target.value))} /></div>
              <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={frontPage} onChange={(e) => setFrontPage(e.target.checked)} />First page has masthead</label>
            </div>
          )}
          <SettingsFields value={draft} onChange={setDraft} sections={['page', 'publication', 'headers', 'chrome']} />
        </div>
        <div className="col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <div className="panel-title !mb-0">Articles ({articleIds.length}/{st.articles.length})</div>
            <div className="flex gap-2 text-xs"><button className="text-blue-600" onClick={() => setArticleIds(st.articles.map((a) => a.id))}>All</button><button className="text-blue-600" onClick={() => setArticleIds([])}>None</button></div>
          </div>
          <div className="scroll-thin max-h-[52vh] space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
            {[...st.articles].sort((a, b) => a.priority - b.priority).map((a) => (
              <label key={a.id} className="flex items-start gap-2 rounded p-1 text-xs hover:bg-slate-50">
                <input type="checkbox" className="mt-0.5" checked={articleIds.includes(a.id)} onChange={() => toggleArticle(a.id)} disabled={mode === 'custom'} />
                <span className="flex-1"><span className="font-semibold text-slate-700">{a.headline}</span><br /><span className="text-slate-400">P{a.priority} {PRIORITY_LABELS[a.priority]} · {a.category_name || 'No category'}{a.featured_image ? ' · photo' : ''}</span></span>
              </label>
            ))}
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={includeAds} onChange={(e) => setIncludeAds(e.target.checked)} />Allocate {st.ads.filter((a) => a.status === 'active').length} active advertisement(s)</label>
        </div>
      </div>
    </Modal>
  );
}
