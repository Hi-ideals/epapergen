import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Newspaper, Plus, Copy, Trash2, LogOut, FileText, Layers, Pencil, KeyRound } from 'lucide-react';
import { api, errorMessage } from '../api/client';
import { useAuth } from '../stores/auth';
import { toast, confirmDialog } from '../stores/ui';
import Modal from '../components/Modal';
import { FullPageLoader } from '../components/Spinner';
import { PAGE_SIZES } from '@shared/pageSizes.js';
import SubscriptionCard from '../components/SubscriptionCard';
import { useAdminTheme, adminThemeClass, ThemePicker } from '../lib/adminTheme';
import ChangePassword from './superadmin/ChangePassword';

export default function Projects() {
  const nav = useNavigate();
  const { user, logout } = useAuth();
  const [projects, setProjects] = useState(null);
  const [creating, setCreating] = useState(false);
  const [pw, setPw] = useState(false);
  const [theme, setTheme] = useAdminTheme();
  const [form, setForm] = useState({ name: '', newspaperName: 'The Daily Chronicle', pageSize: 'A3', columns: 6, language: 'en' });

  const load = async () => {
    try {
      setProjects((await api.get('/projects')).data);
    } catch (e) {
      toast.error(errorMessage(e));
      setProjects([]);
    }
  };
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/projects', {
        name: form.name,
        settings: { newspaperName: form.newspaperName, pageSize: form.pageSize, columns: Number(form.columns), language: form.language },
      });
      nav(`/editor/${data.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };
  const duplicate = async (p) => {
    try { await api.post(`/projects/${p.id}/duplicate`); toast.success('Project duplicated'); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const remove = async (p) => {
    if (!(await confirmDialog({ title: 'Delete project?', message: `"${p.name}" and all of its pages, articles and advertisements will be permanently deleted.`, confirmText: 'Delete', danger: true }))) return;
    try { await api.delete(`/projects/${p.id}`); toast.success('Project deleted'); load(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const rename = async (p) => {
    const name = window.prompt('Project name', p.name);
    if (!name || name === p.name) return;
    try { await api.put(`/projects/${p.id}`, { name }); load(); } catch (e) { toast.error(errorMessage(e)); }
  };

  const COVERS = ['from-sky-500 via-blue-600 to-indigo-700', 'from-fuchsia-500 via-purple-600 to-indigo-700', 'from-amber-400 via-orange-500 to-rose-600', 'from-emerald-400 via-teal-500 to-cyan-700'];
  const totals = (projects || []).reduce((t, p) => ({ pages: t.pages + Number(p.page_count || 0), articles: t.articles + Number(p.article_count || 0) }), { pages: 0, articles: 0 });
  return (
    <div className={`${adminThemeClass(theme)} flex h-full flex-col bg-gradient-to-br from-slate-50 via-indigo-50 to-violet-100`}>
      <header className="flex items-center justify-between bg-gradient-to-r from-navy-950 via-indigo-950 to-violet-950 px-6 py-3.5 text-white shadow-lg">
        <div className="flex items-center gap-2.5 text-[17px] font-bold">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-fuchsia-600 shadow-lg"><Newspaper size={19} /></div>
          {user?.newspaper_name || 'E-Paper Designer'}
        </div>
        <div className="flex items-center gap-3 text-[14px] text-indigo-100">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-600 text-[13px] font-bold text-white">{(user?.name || '?').slice(0, 1).toUpperCase()}</div>
          {user?.name}
          <ThemePicker theme={theme} setTheme={setTheme} />
          {!user?.impersonatedBy && <button className="tb-btn" onClick={() => setPw(true)}><KeyRound size={15} /> My account</button>}
          {!user?.impersonatedBy && <button className="tb-btn" onClick={() => { logout(); nav('/login'); }}><LogOut size={15} /> Sign out</button>}
        </div>
      </header>
      <main className="scroll-thin flex-1 overflow-y-auto">
        <section className="bg-animated relative overflow-hidden bg-gradient-to-r from-indigo-700 via-violet-700 to-fuchsia-700 px-8 py-10 text-white">
          <div className="animate-blob pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-sky-400/30 blur-3xl" />
          <div className="relative mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-[15px] text-indigo-200">Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''} 👋</p>
              <h1 className="mt-1 text-4xl font-extrabold tracking-tight">Your newspaper editions</h1>
              <p className="mt-2 max-w-xl text-[15.5px] text-indigo-100/85">Each edition keeps its own articles, photos, advertisements and pages. Open one and press <b>AUTO GENERATE</b>.</p>
            </div>
            <div className="flex items-center gap-3">
              {[['Editions', projects?.length ?? 0], ['Pages', totals.pages], ['Articles', totals.articles]].map(([l, v]) => (
                <div key={l} className="rounded-2xl bg-white/10 px-5 py-3 text-center ring-1 ring-white/20 backdrop-blur">
                  <div className="text-2xl font-extrabold">{v}</div><div className="text-[12.5px] uppercase tracking-wide text-indigo-200">{l}</div>
                </div>
              ))}
              <button className="flex items-center gap-2 rounded-2xl bg-white px-5 py-4 text-[15px] font-bold text-indigo-700 shadow-xl shadow-indigo-950/30 transition hover:scale-[1.03]" onClick={() => setCreating(true)}><Plus size={18} /> New edition</button>
            </div>
          </div>
        </section>
        <div className="mx-auto max-w-6xl p-8">
          <SubscriptionCard refreshKey={projects?.length} />
          {!projects ? <FullPageLoader /> : projects.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-indigo-200 bg-white/60 p-16 text-center text-slate-500">No projects yet. Create your first edition.</div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((p, i) => (
                <div key={p.id} className="group overflow-hidden rounded-2xl bg-white shadow-md shadow-indigo-900/5 ring-1 ring-indigo-100 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-indigo-900/10">
                  <button className={`relative flex h-40 w-full items-center justify-center overflow-hidden bg-gradient-to-br ${COVERS[i % COVERS.length]} p-4 text-center`} onClick={() => nav(`/editor/${p.id}`)}>
                    <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(#fff 1px, transparent 1px)', backgroundSize: '16px 16px' }} />
                    <div className="relative w-full rounded-lg bg-white/95 px-3 py-3 shadow-lg transition group-hover:scale-[1.03]">
                      <div className="truncate text-[26px] leading-tight text-slate-900" style={{ fontFamily: "'UnifrakturMaguntia', 'Noto Serif Kannada', serif" }}>{p.settings.newspaperName}</div>
                      <div className="mt-1 border-t-2 border-slate-900" />
                      <div className="mt-1 text-[12px] text-slate-500">{p.settings.pageSize} · {p.settings.columns} columns · {p.settings.edition}</div>
                    </div>
                  </button>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-[16px] font-bold text-slate-800">{p.name}</h3>
                        <p className="mt-1 flex items-center gap-3 text-[13px] text-slate-500">
                          <span className="flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700"><Layers size={12} />{p.page_count} pages</span>
                          <span className="flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-violet-700"><FileText size={12} />{p.article_count} articles</span>
                        </p>
                        <p className="mt-1.5 text-[12px] text-slate-400">Updated {new Date(p.updated_at).toLocaleString()}</p>
                      </div>
                      <div className="flex opacity-60 transition group-hover:opacity-100">
                        <button title="Rename" className="rounded-lg p-1.5 hover:bg-indigo-50" onClick={() => rename(p)}><Pencil size={16} /></button>
                        <button title="Duplicate" className="rounded-lg p-1.5 hover:bg-indigo-50" onClick={() => duplicate(p)}><Copy size={16} /></button>
                        <button title="Delete" className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" onClick={() => remove(p)}><Trash2 size={16} /></button>
                      </div>
                    </div>
                    <button className="btn-primary mt-4 w-full" onClick={() => nav(`/editor/${p.id}`)}>Open designer</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      {pw && <ChangePassword onClose={() => setPw(false)} />}
      {creating && (
        <Modal title="New newspaper edition" onClose={() => setCreating(false)} width="max-w-md"
          footer={<><button className="btn-secondary" onClick={() => setCreating(false)}>Cancel</button><button className="btn-primary" form="newproj">Create</button></>}>
          <form id="newproj" onSubmit={create} className="space-y-3">
            <div><label className="label">Project name</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. 22 Nov 2026 – City Edition" /></div>
            <div><label className="label">Newspaper name (masthead)</label><input className="input" value={form.newspaperName} onChange={(e) => setForm({ ...form, newspaperName: e.target.value })} /></div>
            <div className="grid grid-cols-3 gap-2">
              <div><label className="label">Page size</label><select className="input" value={form.pageSize} onChange={(e) => setForm({ ...form, pageSize: e.target.value })}>{Object.entries(PAGE_SIZES).filter(([k]) => k !== 'CUSTOM').map(([k]) => <option key={k} value={k}>{k}</option>)}</select></div>
              <div><label className="label">Columns</label><input className="input" type="number" min={1} max={12} value={form.columns} onChange={(e) => setForm({ ...form, columns: e.target.value })} /></div>
              <div><label className="label">Language</label><select className="input" value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value })}><option value="en">English</option><option value="kn">ಕನ್ನಡ</option><option value="hi">हिन्दी</option></select></div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
