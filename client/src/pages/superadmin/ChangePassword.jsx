// "My account": change your own name, login email and password (super admin and newspaper admins).
import { useState } from 'react';
import { User, KeyRound, Eye, EyeOff } from 'lucide-react';
import Modal from '../../components/Modal';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';
import { useAuth } from '../../stores/auth';

export default function ChangePassword({ onClose, initialTab = 'profile' }) {
  const user = useAuth((s) => s.user);
  const [tab, setTab] = useState(initialTab);
  const [p, setP] = useState({ name: user?.name || '', email: user?.email || '', newspaper_name: user?.newspaper_name || '', current: '' });
  const [f, setF] = useState({ current: '', password: '', again: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const emailChanged = p.email.trim().toLowerCase() !== (user?.email || '');
  const isAdmin = user?.role === 'admin';

  const saveProfile = async () => {
    setBusy(true);
    try {
      const { data } = await api.put('/auth/profile', { name: p.name, email: p.email, ...(isAdmin ? { newspaper_name: p.newspaper_name } : {}), current: p.current || undefined });
      useAuth.setState({ user: { ...user, ...data.user } });
      toast.success(emailChanged ? `Saved — sign in with ${data.user.email} from now on` : 'Details saved');
      onClose();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const savePassword = async () => {
    if (!show && f.password !== f.again) return toast.error('The new passwords are not the same.');
    setBusy(true);
    try { await api.put('/auth/password', { current: f.current, password: f.password }); toast.success('Password changed'); onClose(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  const type = show ? 'text' : 'password';

  return (
    <Modal title="My account" onClose={onClose} width="max-w-md"
      footer={<>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        {tab === 'profile'
          ? <button className="btn-primary" disabled={busy || p.name.trim().length < 2 || !p.email || (emailChanged && !p.current)} onClick={saveProfile}>Save details</button>
          : <button className="btn-primary" disabled={busy || !f.current || f.password.length < 8} onClick={savePassword}>Change password</button>}
      </>}>
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[14px] font-semibold">
        <button className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${tab === 'profile' ? 'bg-white text-indigo-700 shadow' : 'text-slate-600'}`} onClick={() => setTab('profile')}><User size={15} />Name & email</button>
        <button className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${tab === 'password' ? 'bg-white text-indigo-700 shadow' : 'text-slate-600'}`} onClick={() => setTab('password')}><KeyRound size={15} />Password</button>
      </div>

      {tab === 'profile' ? (
        <div className="space-y-3">
          <div><label className="label">Your name</label><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></div>
          {isAdmin && <div><label className="label">Newspaper name</label><input className="input" value={p.newspaper_name} onChange={(e) => setP({ ...p, newspaper_name: e.target.value })} /></div>}
          <div><label className="label">Login email (user name)</label><input className="input" type="email" value={p.email} onChange={(e) => setP({ ...p, email: e.target.value })} /></div>
          {emailChanged && (
            <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
              <label className="label">Current password (needed to change the email)</label>
              <input className="input" type="password" value={p.current} onChange={(e) => setP({ ...p, current: e.target.value })} autoComplete="current-password" />
              <p className="mt-1 text-[12.5px] text-amber-800">After saving, sign in with the new email.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div><label className="label">Current password</label><input className="input" type={type} value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} autoComplete="current-password" /></div>
          <div><label className="label">New password (8+ characters)</label>
            <div className="relative"><input className="input !pr-10" type={type} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-indigo-600" onClick={() => setShow((v) => !v)} title={show ? 'Hide' : 'Show'}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></div>
          {!show && <div><label className="label">Repeat new password</label><input className="input" type="password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} autoComplete="new-password" /></div>}
        </div>
      )}
    </Modal>
  );
}
