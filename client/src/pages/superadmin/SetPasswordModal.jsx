// Super admin sets a newspaper admin's password: typed by hand (show / hide) or generated.
import { useEffect, useState } from 'react';
import { Eye, EyeOff, Wand2, Copy, Check, KeyRound } from 'lucide-react';
import Modal from '../../components/Modal';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';

const gen = () => {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '@#$%&*!'];
  const rnd = (s) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length];
  const chars = [...sets.map(rnd), ...Array.from({ length: 8 }, () => rnd(sets.join('')))];
  for (let i = chars.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
};

function strength(p) {
  let n = 0;
  if (p.length >= 8) n++;
  if (p.length >= 12) n++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) n++;
  if (/\d/.test(p)) n++;
  if (/[^A-Za-z0-9]/.test(p)) n++;
  return [['Too short', 'bg-red-500'], ['Weak', 'bg-red-500'], ['Fair', 'bg-amber-500'], ['Good', 'bg-lime-500'], ['Strong', 'bg-emerald-500'], ['Very strong', 'bg-emerald-600']][p.length < 8 ? 0 : n];
}

export default function SetPasswordModal({ user, onClose }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(true);
  const [email, setEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [copied, setCopied] = useState(false);
  // the password the super admin set last time (if the admin has not chosen their own since)
  const [current, setCurrent] = useState(undefined);
  const [showCur, setShowCur] = useState(false);
  useEffect(() => { api.get(`/superadmin/admins/${user.id}/password`).then((r) => setCurrent(r.data)).catch(() => setCurrent({ password: null })); }, [user.id]);
  const [label, color] = strength(pw);
  const mismatch = !show && pw2 && pw2 !== pw;
  const ok = pw.length >= 8 && (show || pw2 === pw);

  const save = async () => {
    setBusy(true);
    try {
      const { data } = await api.post(`/superadmin/admins/${user.id}/password`, { password: pw, send_email: email });
      setDone(data);
      toast.success('Password changed');
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const copy = () => {
    navigator.clipboard?.writeText(`Sign in: ${location.origin}/login\nEmail: ${user.email}\nPassword: ${pw}`);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  if (done) {
    return (
      <Modal title="Password changed" onClose={onClose} width="max-w-md" footer={<button className="btn-primary" onClick={onClose}>Done</button>}>
        <p className="text-[14px] text-slate-600">New sign-in details for <b>{user.email}</b>:</p>
        <div className="mt-2 flex items-center gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
          <span className="flex-1 break-all font-mono text-[17px] font-bold tracking-wide text-slate-800">{pw}</span>
          <button className="btn-secondary !px-2.5 !py-1.5 text-[13px]" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy'}</button>
        </div>
        <p className={`mt-3 rounded-lg p-2 text-[13px] ${done.mail?.sent ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
          {done.mail?.sent ? 'It was emailed to the admin.' : email ? `Not emailed${done.mail?.error ? `: ${done.mail.error}` : ''} — give it to the admin yourself.` : 'Not emailed — give it to the admin yourself.'}
        </p>
      </Modal>
    );
  }

  return (
    <Modal title="Password" onClose={onClose} width="max-w-md"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!ok || busy} onClick={save}><KeyRound size={15} />{busy ? 'Saving…' : 'Change password'}</button></>}>
      <p className="mb-3 text-[13.5px] text-slate-600">For <b className="text-slate-700">{user.newspaper_name || user.name}</b> ({user.email}). Type your own password or generate one. The old password stops working.</p>
      <div className="mb-4 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
        <div className="label !mb-1">Current password</div>
        {current === undefined ? <div className="text-[13px] text-slate-600">Loading…</div> : current.password ? (
          <>
            <div className="flex items-center gap-2">
              <span className="flex-1 break-all font-mono text-[16px] font-bold tracking-wide text-slate-800">{showCur ? current.password : '•'.repeat(Math.min(14, current.password.length))}</span>
              <button type="button" className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:text-indigo-600" title={showCur ? 'Hide' : 'Show'} onClick={() => setShowCur((v) => !v)}>{showCur ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              <button type="button" className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:text-indigo-600" title="Copy" onClick={() => { navigator.clipboard?.writeText(current.password); toast.success('Copied'); }}><Copy size={16} /></button>
            </div>
            <div className="text-[12px] text-slate-600">Set by the super admin on {new Date(current.set_at).toLocaleString('en-IN')}</div>
          </>
        ) : (
          <div className="text-[13px] leading-snug text-slate-600">Not available — either the admin chose their own password, or it was set before this feature. Set a new one below; after that it can always be seen here.</div>
        )}
      </div>
      <label className="label">New password</label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <input className="input !pr-10 font-mono !text-[15px]" type={show ? 'text' : 'password'} value={pw} autoFocus autoComplete="new-password"
            onChange={(e) => setPw(e.target.value)} placeholder="At least 8 characters" />
          <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-600 hover:text-indigo-600" title={show ? 'Hide' : 'Show'} onClick={() => setShow((v) => !v)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        <button type="button" className="btn-secondary !px-2.5" title="Generate a strong password" onClick={() => { setPw(gen()); setShow(true); setPw2(''); }}><Wand2 size={15} />Generate</button>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.min(100, (pw.length / 14) * 100)}%` }} /></div>
        <span className="w-20 text-right text-[12px] font-semibold text-slate-600">{label}</span>
      </div>
      {!show && (
        <div className="mt-3">
          <label className="label">Type it again</label>
          <input className={`input font-mono ${mismatch ? '!border-red-400' : ''}`} type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
          {mismatch && <p className="mt-0.5 text-[12.5px] text-red-600">The two passwords are not the same.</p>}
        </div>
      )}
      <label className="mt-4 flex items-center gap-2 text-[14px] text-slate-700"><input type="checkbox" className="accent-indigo-600" checked={email} onChange={(e) => setEmail(e.target.checked)} />Email the new password to the admin</label>
    </Modal>
  );
}
