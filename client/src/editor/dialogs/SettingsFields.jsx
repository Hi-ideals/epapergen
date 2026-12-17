import { PAGE_SIZES, pageDimensionsMm } from '@shared/pageSizes.js';
import { MASTHEAD_STYLES, INNER_HEADER_STYLES } from '@shared/headers.js';
import { cssGradient } from '@shared/elements.js';

/** Page & publication settings form shared by Auto Generate and Page Settings dialogs. */
export default function SettingsFields({ value: s, onChange, sections = ['page', 'publication', 'headers', 'chrome', 'guides'] }) {
  const set = (k, num) => (e) => onChange({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : num ? Number(e.target.value) : e.target.value });
  const setM = (k) => (e) => onChange({ ...s, margins: { ...s.margins, [k]: Number(e.target.value) } });
  const setSub = (grp, k) => (e) => onChange({ ...s, [grp]: { ...s[grp], [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value } });
  const dim = pageDimensionsMm(s);
  return (
    <div className="space-y-4">
      {sections.includes('page') && (
        <section>
          <div className="panel-title">Page size & grid</div>
          <div className="grid grid-cols-4 gap-2">
            <div className="col-span-2"><label className="label">Page size</label>
              <select className="input" value={s.pageSize} onChange={set('pageSize')}>{Object.entries(PAGE_SIZES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
            <div className="col-span-2"><label className="label">Orientation</label>
              <select className="input" value={s.orientation} onChange={set('orientation')}><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></div>
            {s.pageSize === 'CUSTOM' && <>
              <div className="col-span-2"><label className="label">Width (mm)</label><input className="input" type="number" min={50} max={2000} value={s.customWidth} onChange={set('customWidth', true)} /></div>
              <div className="col-span-2"><label className="label">Height (mm)</label><input className="input" type="number" min={50} max={2000} value={s.customHeight} onChange={set('customHeight', true)} /></div>
            </>}
            <div><label className="label">Columns</label><input className="input" type="number" min={1} max={12} value={s.columns} onChange={set('columns', true)} /></div>
            <div><label className="label">Column gap (mm)</label><input className="input" type="number" step={0.5} min={0} value={s.columnGap} onChange={set('columnGap', true)} /></div>
            <div><label className="label">Body size (px)</label><input className="input" type="number" step={0.1} min={6} max={20} value={s.baseFontSize} onChange={set('baseFontSize', true)} /></div>
            <div><label className="label">Bleed (mm)</label><input className="input" type="number" step={0.5} min={0} value={s.bleed} onChange={set('bleed', true)} /></div>
            {['top', 'right', 'bottom', 'left'].map((k) => (
              <div key={k}><label className="label">Margin {k} (mm)</label><input className="input" type="number" step={0.5} min={0} value={s.margins[k]} onChange={setM(k)} /></div>
            ))}
            <div><label className="label">Print-safe (mm)</label><input className="input" type="number" step={0.5} min={0} value={s.safeArea} onChange={set('safeArea', true)} /></div>
          </div>
          <p className="mt-1 text-[12.5px] text-slate-500">Trim size {dim.width} × {dim.height} mm{s.bleed ? `, ${s.bleed} mm bleed` : ''}.</p>
        </section>
      )}
      {sections.includes('publication') && (
        <section>
          <div className="panel-title">Publication</div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Newspaper name</label><input className="input" value={s.newspaperName} onChange={set('newspaperName')} /></div>
            <div><label className="label">Tagline</label><input className="input" value={s.tagline} onChange={set('tagline')} /></div>
            <div><label className="label">Edition</label><input className="input" value={s.edition} onChange={set('edition')} /></div>
            <div><label className="label">Issue date</label><input className="input" type="date" value={s.issueDate || ''} onChange={set('issueDate')} /></div>
            <div><label className="label">Price</label><input className="input" value={s.price} onChange={set('price')} /></div>
            <div><label className="label">Date language</label><select className="input" value={s.language} onChange={set('language')}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option><option value="hi">हिन्दी</option></select></div>
          </div>
        </section>
      )}
      {sections.includes('headers') && (
        <section>
          <div className="panel-title">Header templates</div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Front page masthead</label>
              <select className="input" value={s.mastheadStyle} onChange={set('mastheadStyle')}>{MASTHEAD_STYLES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
            <div><label className="label">Inner page header</label>
              <select className="input" value={s.innerHeaderStyle} onChange={set('innerHeaderStyle')}>{INNER_HEADER_STYLES.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            {[['primary', 'Main'], ['secondary', 'Accent'], ['text', 'Text']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-1.5">{l}
                <input type="color" className="h-8 w-10 rounded-md border" value={s.headerColors[k]} onChange={(e) => onChange({ ...s, headerColors: { ...s.headerColors, [k]: e.target.value } })} /></label>
            ))}
            <label className="flex items-center gap-1.5"><input type="checkbox" className="accent-indigo-600" checked={!!s.headerColors.gradient} onChange={(e) => onChange({ ...s, headerColors: { ...s.headerColors, gradient: e.target.checked } })} />Gradient</label>
            <div className="h-6 w-20 rounded-md ring-1 ring-slate-200" style={{ background: s.headerColors.gradient ? cssGradient({ colors: [s.headerColors.primary, s.headerColors.secondary], angle: 90 }) : s.headerColors.primary }} />
          </div>
        </section>
      )}
      {sections.includes('chrome') && (
        <section>
          <div className="panel-title">Header, footer & page numbers</div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.header.enabled} onChange={setSub('header', 'enabled')} />Running header on inner pages</label>
            <input className="input" placeholder="Header section title (optional)" value={s.header.text} onChange={setSub('header', 'text')} />
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.footer.enabled} onChange={setSub('footer', 'enabled')} />Footer</label>
            <input className="input" placeholder="Footer text (default: paper • edition)" value={s.footer.text} onChange={setSub('footer', 'text')} />
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.pageNumbers.enabled} onChange={setSub('pageNumbers', 'enabled')} />Page numbers</label>
            <select className="input" value={s.pageNumbers.position} onChange={setSub('pageNumbers', 'position')}>
              <option value="footer-center">Footer centre</option><option value="footer-left">Footer left</option><option value="footer-right">Footer right</option><option value="header-right">Header right</option>
            </select>
          </div>
        </section>
      )}
      {sections.includes('guides') && (
        <section>
          <div className="panel-title">Editor guides</div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.showGrid} onChange={set('showGrid')} />Grid</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.showGuides} onChange={set('showGuides')} />Columns, margins & safe area</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.showBleed} onChange={set('showBleed')} />Bleed guide</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.snapToGrid} onChange={set('snapToGrid')} />Snap to grid</label>
            <label className="flex items-center gap-2">Grid size (mm)<input className="input w-20" type="number" min={1} step={0.5} value={s.gridSize} onChange={set('gridSize', true)} /></label>
          </div>
        </section>
      )}
    </div>
  );
}
