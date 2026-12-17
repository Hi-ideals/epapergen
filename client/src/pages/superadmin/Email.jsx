import { useEffect, useState } from 'react';
import { Send, Save, CheckCircle2, XCircle, Mail, RefreshCw } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';
import { useAuth } from '../../stores/auth';
import { PageHead } from './SuperLayout';

const PRESETS = [
  ['Gmail', { host: 'smtp.gmail.com', port: 587, secure: false }],
  ['Outlook / Office 365', { host: 'smtp.office365.com', port: 587, secure: false }],
  ['Zoho', { host: 'smtp.zoho.in', port: 465, secure: true }],
  ['Hostinger', { host: 'smtp.hostinger.com', port: 465, secure: true }],
  ['Amazon SES (Mumbai)', { host: 'email-smtp.ap-south-1.amazonaws.com', port: 587, secure: false }],
];
const NOTIFY = [['welcome', 'Welcome email with sign-in details'], ['status', 'Account activated / deactivated'], ['plan', 'Plan assigned or renewed'], ['expiry', 'Expiry reminders'], ['passwordReset', '“Forgot password” emails']];

export default function Email() {
  const me = useAuth((s) => s.user);
  const [s, setS] = useState(null);
  const [pass, setPass] = useState('');
  const [to, setTo] = useState(me?.email || '');
  const [busy, setBusy] = useState('');
  const [logs, setLogs] = useState([]);
  const loadLogs = () => api.get('/superadmin/emails?limit=50').then((r) => setLogs(r.data)).catch(() => {});
  useEffect(() => { api.get('/superadmin/settings/smtp').then((r) => setS(r.data)).catch((e) => toast.error(errorMessage(e))); loadLogs(); }, []);
  if (!s) return null;
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const body = () => ({ host: s.host, port: Number(s.port) || 587, secure: !!s.secure, user: s.user || '', pass: pass || undefined, fromName: s.fromName || '', fromEmail: s.fromEmail || '', enabled: !!s.enabled, notify: s.notify });
  const save = async () => {
    setBusy('save');
    try { setS((await api.put('/superadmin/settings/smtp', body())).data); setPass(''); toast.success('Email settings saved'); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); }
  };
  const test = async () => {
    setBusy('test');
    try { await api.post('/superadmin/settings/smtp/test', { to, settings: body() }); toast.success(`Test email sent to ${to}`); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(''); loadLogs(); }
  };
  const runReminders = async () => {
    try { const { data } = await api.post('/superadmin/reminders/run'); toast.info(data.skipped || `${data.sent} reminder(s) sent`); loadLogs(); } catch (e) { toast.error(errorMessage(e)); }
  };
  return (
    <div>
      <PageHead title="Platform email (SMTP)" subtitle="Used for welcome emails, plan changes, expiry reminders and password resets">
        <button className="btn-primary" onClick={save} disabled={busy === 'save'}><Save size={16} />Save settings</button>
      </PageHead>
      <div className="grid gap-6 p-8 xl:grid-cols-3">
        <section className="sa-card space-y-4 p-5 xl:col-span-2">
          <label className={`flex items-center justify-between rounded-xl p-3 ring-1 ${s.enabled ? 'bg-emerald-50 ring-emerald-200' : 'bg-slate-50 ring-slate-200'}`}>
            <span><b className="text-[15px]">Send platform emails</b><span className="block text-[13px] text-slate-600">Switch off to stop all automatic emails (test emails still work).</span></span>
            <input type="checkbox" className="h-5 w-5 accent-emerald-600" checked={!!s.enabled} onChange={(e) => set('enabled', e.target.checked)} />
          </label>
          <div><div className="panel-title">Quick fill</div><div className="flex flex-wrap gap-1.5">{PRESETS.map(([n, p]) => <button key={n} className="btn-secondary !px-2.5 !py-1 text-[13px]" onClick={() => setS((x) => ({ ...x, ...p }))}>{n}</button>)}</div></div>
          <div className="grid grid-cols-12 gap-3">
            <div className="col-span-6"><label className="label">SMTP host</label><input className="input" value={s.host} onChange={(e) => set('host', e.target.value)} placeholder="smtp.example.com" /></div>
            <div className="col-span-3"><label className="label">Port</label><input className="input" type="number" value={s.port} onChange={(e) => set('port', e.target.value)} /></div>
            <div className="col-span-3"><label className="label">Encryption</label><select className="input" value={s.secure ? 'ssl' : 'tls'} onChange={(e) => set('secure', e.target.value === 'ssl')}><option value="tls">STARTTLS (587)</option><option value="ssl">SSL/TLS (465)</option></select></div>
            <div className="col-span-6"><label className="label">Username</label><input className="input" value={s.user || ''} onChange={(e) => set('user', e.target.value)} autoComplete="off" /></div>
            <div className="col-span-6"><label className="label">Password {s.hasPassword && <span className="font-normal text-emerald-600">(saved — leave empty to keep)</span>}</label><input className="input" type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" placeholder={s.hasPassword ? '••••••••' : 'App password'} /></div>
            <div className="col-span-6"><label className="label">From name</label><input className="input" value={s.fromName || ''} onChange={(e) => set('fromName', e.target.value)} /></div>
            <div className="col-span-6"><label className="label">From email</label><input className="input" type="email" value={s.fromEmail || ''} onChange={(e) => set('fromEmail', e.target.value)} placeholder="noreply@yourdomain.com" /></div>
          </div>
          <p className="rounded-lg bg-indigo-50 p-2.5 text-[12.5px] text-indigo-900">Gmail: turn on 2-step verification and create an <b>App password</b> (Google Account → Security → App passwords); use it here, not your normal password. The password is stored encrypted.</p>
          <div>
            <div className="panel-title">Which emails to send</div>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {NOTIFY.map(([k, l]) => <label key={k} className="flex items-center gap-2 text-[14px] text-slate-700"><input type="checkbox" className="accent-indigo-600" checked={s.notify?.[k] !== false} onChange={(e) => set('notify', { ...s.notify, [k]: e.target.checked })} />{l}</label>)}
            </div>
          </div>
        </section>
        <div className="space-y-6">
          <section className="sa-card p-5">
            <h3 className="mb-2 text-[15.5px] font-bold text-slate-800">Send a test email</h3>
            <p className="mb-2 text-[13px] text-slate-600">Uses the settings in the form, even before you save them.</p>
            <input className="input" type="email" value={to} onChange={(e) => setTo(e.target.value)} />
            <button className="btn-primary mt-2 w-full" onClick={test} disabled={busy === 'test' || !s.host || !to}><Send size={15} />{busy === 'test' ? 'Sending…' : 'Send test email'}</button>
            <button className="btn-secondary mt-2 w-full !py-1.5 text-[13px]" onClick={runReminders}><RefreshCw size={14} />Send due expiry reminders now</button>
          </section>
          <section className="sa-card p-5">
            <h3 className="mb-2 flex items-center gap-1.5 text-[15.5px] font-bold text-slate-800"><Mail size={16} />Email log</h3>
            <ul className="max-h-[420px] space-y-1.5 overflow-y-auto text-[13px]">
              {logs.map((l) => (
                <li key={l.id} className="rounded-lg bg-slate-50 p-2 ring-1 ring-slate-100">
                  <div className="flex items-center gap-1.5">{l.status === 'sent' ? <CheckCircle2 size={14} className="text-emerald-600" /> : <XCircle size={14} className="text-red-600" />}<b className="truncate">{l.subject}</b></div>
                  <div className="text-slate-600">{l.to_email} · {new Date(l.created_at).toLocaleString('en-IN')}</div>
                  {l.error && <div className="text-red-600">{l.error}</div>}
                </li>
              ))}
              {!logs.length && <li className="text-slate-600">No emails yet.</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
