import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';
import { PageHead, SA_THEMES, useSaTheme } from './SuperLayout';
import { Check } from 'lucide-react';

export default function Settings() {
  const [s, setS] = useState(null);
  const [theme, setTheme] = useSaTheme();
  useEffect(() => { api.get('/superadmin/settings/general').then((r) => setS({ ...r.data, reminderText: (r.data.reminderDays || []).join(', ') })).catch((e) => toast.error(errorMessage(e))); }, []);
  if (!s) return null;
  const save = async () => {
    try {
      const reminderDays = s.reminderText.split(/[ ,]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0 && n <= 90).slice(0, 5);
      const { data } = await api.put('/superadmin/settings/general', { platformName: s.platformName, allowSignup: !!s.allowSignup, supportEmail: s.supportEmail || '', reminderDays, baseDomain: s.baseDomain || '', serverTarget: s.serverTarget || '' });
      setS({ ...data, reminderText: data.reminderDays.join(', ') });
      toast.success('Settings saved');
    } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <div>
      <PageHead title="Platform settings"><button className="btn-primary" onClick={save}><Save size={16} />Save</button></PageHead>
      <div className="max-w-3xl space-y-5 p-8">
        <section className="sa-card space-y-3 p-5">
          <h3 className="text-[16.5px] font-bold text-slate-800">Console colours</h3>
          <p className="text-[13.5px] text-slate-600">Colour scheme of this super admin console (saved in this browser). Newspaper admins keep their own teal theme.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SA_THEMES.map(([k, label, c]) => (
              <button key={k} onClick={() => setTheme(k)} className={`group overflow-hidden rounded-2xl text-left ring-2 transition hover:-translate-y-1 ${theme === k ? 'ring-slate-900 shadow-xl' : 'ring-transparent shadow-md'}`}>
                <div className="relative h-20" style={{ background: `linear-gradient(135deg, ${c[0]}, ${c[1]} 55%, ${c[2]})` }}>
                  {theme === k && <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-900 shadow"><Check size={14} /></span>}
                </div>
                <div className="bg-white px-3 py-2 text-[13.5px] font-semibold text-slate-800">{label}</div>
              </button>
            ))}
          </div>
        </section>
        <section className="sa-card space-y-3 p-5">
          <div><label className="label">Platform name</label><input className="input" value={s.platformName} onChange={(e) => setS({ ...s, platformName: e.target.value })} /><p className="mt-0.5 text-[12.5px] text-slate-600">Shown on the login page and in emails.</p></div>
          <div><label className="label">Support email</label><input className="input" type="email" value={s.supportEmail || ''} onChange={(e) => setS({ ...s, supportEmail: e.target.value })} placeholder="support@yourdomain.com" /></div>
          <label className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-[14px] ring-1 ring-slate-200">
            <input type="checkbox" className="mt-1 accent-indigo-600" checked={!!s.allowSignup} onChange={(e) => setS({ ...s, allowSignup: e.target.checked })} />
            <span><b>Allow newspapers to sign up themselves</b><span className="block text-[13px] text-slate-600">New sign-ups get the plan marked “Default” on the Plans page. Switch off to create every newspaper yourself.</span></span>
          </label>
          <div><label className="label">Expiry reminder emails (days before the end)</label><input className="input !w-60" value={s.reminderText} onChange={(e) => setS({ ...s, reminderText: e.target.value })} placeholder="7, 1" /><p className="mt-0.5 text-[12.5px] text-slate-600">An email is also sent on the day the plan expires. Needs Email (SMTP).</p></div>
        </section>
        <section className="sa-card space-y-3 p-5">
          <h3 className="text-[15.5px] font-bold text-slate-800">Domains</h3>
          <div><label className="label">Server address (IP or host name)</label><input className="input" value={s.serverTarget || ''} onChange={(e) => setS({ ...s, serverTarget: e.target.value })} placeholder="e.g. 203.0.113.10 or app.your-platform.com" />
            <p className="mt-0.5 text-[12.5px] text-slate-600">Newspapers’ own domains must point here (an A record for an IP, a CNAME for a host name). Used for the DNS instructions and the automatic check.</p></div>
          <div><label className="label">Base domain for subdomains</label><input className="input" value={s.baseDomain || ''} onChange={(e) => setS({ ...s, baseDomain: e.target.value })} placeholder="e.g. your-platform.com" />
            <p className="mt-0.5 text-[12.5px] text-slate-600">Lets you give a newspaper an address like <b>kashiputra.your-platform.com</b> with no DNS work for them. Needs one wildcard record at your DNS provider: <span className="font-mono">*.your-platform.com → the server</span>, and a wildcard HTTPS certificate.</p></div>
        </section>
      </div>
    </div>
  );
}
