// Web addresses of one newspaper: its own domain (DNS-verified) or a subdomain of the platform.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Globe, Plus, RefreshCw, Star, Trash2, ExternalLink, Copy, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { api, errorMessage } from '../../api/client';
import { toast, confirmDialog } from '../../stores/ui';

const copy = (t) => { navigator.clipboard?.writeText(t); toast.success('Copied'); };

function Pill({ d }) {
  if (d.status === 'verified') return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[12px] font-bold text-emerald-700"><CheckCircle2 size={12} />Connected</span>;
  if (d.status === 'failed') return <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[12px] font-bold text-red-700"><XCircle size={12} />DNS changed</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[12px] font-bold text-amber-800"><Clock size={12} />Waiting for DNS</span>;
}

function DnsRow({ type, name, value, ok }) {
  return (
    <tr className="align-top">
      <td className="py-1 pr-2 font-bold">{type}</td>
      <td className="py-1 pr-2"><button className="font-mono text-left hover:text-indigo-700" title="Copy" onClick={() => copy(name)}>{name}</button></td>
      <td className="py-1 pr-2"><button className="break-all font-mono text-left hover:text-indigo-700" title="Copy" onClick={() => copy(value)}>{value} <Copy size={11} className="inline" /></button></td>
      <td className="py-1">{ok ? <CheckCircle2 size={15} className="text-emerald-600" /> : <Clock size={15} className="text-amber-500" />}</td>
    </tr>
  );
}

export default function DomainsCard({ userId }) {
  const [data, setData] = useState(null);
  const [mode, setMode] = useState('custom');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(null);
  const load = () => api.get(`/superadmin/admins/${userId}/domains`).then((r) => setData(r.data)).catch((e) => toast.error(errorMessage(e)));
  useEffect(() => { load(); }, [userId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return null;
  const target = data.serverTarget;
  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(target);

  const add = async () => {
    setBusy('add');
    try {
      const { data: d } = await api.post(`/superadmin/admins/${userId}/domains`, mode === 'sub' ? { subdomain: value } : { domain: value });
      toast.success(d.status === 'verified' ? `${d.domain} is connected` : `${d.domain} added — now add the DNS records below`);
      setValue('');
      load();
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(null); }
  };
  const act = async (fn, id, ok) => { setBusy(id); try { const r = await fn(); if (ok) toast[typeof ok === 'function' ? 'info' : 'success'](typeof ok === 'function' ? ok(r.data) : ok); load(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(null); } };
  const remove = async (d) => {
    if (!(await confirmDialog({ title: `Remove ${d.domain}?`, message: 'The newspaper will no longer open on this address.', confirmText: 'Remove', danger: true }))) return;
    act(() => api.delete(`/superadmin/domains/${d.id}`), d.id, 'Domain removed');
  };

  return (
    <section className="sa-card p-5">
      <div className="mb-1 flex items-center gap-2"><Globe size={17} className="text-indigo-600" /><h3 className="text-[15.5px] font-bold text-slate-800">Web address (domain)</h3></div>
      <p className="mb-3 text-[13px] text-slate-600">Give this newspaper its own address. Its admin signs in there, the sign-in page shows the newspaper’s name, and emails link to it.</p>

      <div className="space-y-3">
        {data.domains.map((d) => (
          <div key={d.id} className={`rounded-xl p-3 ring-1 ${d.is_primary ? 'bg-indigo-50/60 ring-indigo-200' : 'bg-slate-50 ring-slate-200'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <a href={`${d.url}/login`} target="_blank" rel="noreferrer" className="font-mono text-[14.5px] font-bold text-slate-800 hover:text-indigo-700">{d.domain}</a>
              <Pill d={d} />
              {d.is_primary && <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[11.5px] font-bold text-white"><Star size={11} />Main</span>}
              <span className="text-[12px] text-slate-600">{d.kind === 'subdomain' ? 'platform subdomain' : 'own domain'}</span>
              <div className="ml-auto flex gap-1">
                {d.kind === 'custom' && <button className="rounded-lg p-1.5 text-slate-600 hover:bg-white" title="Check DNS now" disabled={busy === d.id} onClick={() => act(() => api.post(`/superadmin/domains/${d.id}/verify`), d.id, (x) => (x.status === 'verified' ? `${x.domain} is connected` : 'DNS not ready yet — see below'))}><RefreshCw size={15} className={busy === d.id ? 'animate-spin' : ''} /></button>}
                {!d.is_primary && <button className="rounded-lg p-1.5 text-slate-600 hover:bg-white" title="Make this the main address" onClick={() => act(() => api.put(`/superadmin/domains/${d.id}/primary`), d.id, 'Main address changed')}><Star size={15} /></button>}
                {d.status === 'verified' && <a className="rounded-lg p-1.5 text-slate-600 hover:bg-white" title="Open" href={`${d.url}/login`} target="_blank" rel="noreferrer"><ExternalLink size={15} /></a>}
                <button className="rounded-lg p-1.5 text-red-500 hover:bg-white" title="Remove" onClick={() => remove(d)}><Trash2 size={15} /></button>
              </div>
            </div>
            {d.kind === 'custom' && d.status !== 'verified' && (
              <div className="mt-2 rounded-lg bg-white p-2.5 text-[12.5px] ring-1 ring-slate-200">
                <div className="mb-1 font-semibold text-slate-700">Add these records at the domain’s DNS provider (GoDaddy, Hostinger, Cloudflare…):</div>
                <table className="w-full"><tbody>
                  {target
                    ? <DnsRow type={isIp ? 'A' : 'CNAME'} name={d.domain} value={target} ok={d.dns_ok} />
                    : <tr><td colSpan={4} className="py-1 text-amber-700">Point {d.domain} at your server (A record with the server’s IP). Tip: enter the server IP / host name in <Link className="underline" to="/superadmin/settings">Settings → Domains</Link> to have it checked here.</td></tr>}
                  <DnsRow type="TXT" name={d.txt.name} value={d.txt.value} ok={d.txt_ok} />
                </tbody></table>
                {d.last_error && <div className="mt-1 text-amber-700">{d.last_error}</div>}
                <div className="mt-1 text-slate-600">DNS changes can take a few minutes up to a day. This is checked automatically every hour{d.last_checked_at ? ` (last ${new Date(d.last_checked_at).toLocaleString('en-IN')})` : ''}.</div>
              </div>
            )}
          </div>
        ))}
        {!data.domains.length && <p className="rounded-xl bg-slate-50 p-3 text-[13.5px] text-slate-600 ring-1 ring-slate-100">No address yet — this newspaper signs in on the platform’s normal page.</p>}
      </div>

      <div className="mt-4 rounded-xl border border-dashed border-slate-300 p-3">
        <div className="mb-2 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5 text-[13px] font-semibold">
          <button className={`rounded-md py-1.5 ${mode === 'custom' ? 'bg-white text-indigo-700 shadow' : 'text-slate-600'}`} onClick={() => setMode('custom')}>Own domain</button>
          <button className={`rounded-md py-1.5 ${mode === 'sub' ? 'bg-white text-indigo-700 shadow' : 'text-slate-600'}`} onClick={() => setMode('sub')}>Platform subdomain</button>
        </div>
        {mode === 'sub' && !data.baseDomain ? (
          <p className="text-[13px] text-amber-700">Set the platform’s base domain first in <Link className="font-semibold underline" to="/superadmin/settings">Settings → Domains</Link>.</p>
        ) : (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input className={`input ${mode === 'sub' ? '!pr-[calc(1ch*var(--n))]' : ''}`} style={mode === 'sub' ? { '--n': data.baseDomain.length + 4 } : undefined} value={value} onChange={(e) => setValue(e.target.value)}
                placeholder={mode === 'sub' ? 'kashiputra' : 'epaper.kashiputra.com'} onKeyDown={(e) => e.key === 'Enter' && value && add()} />
              {mode === 'sub' && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[13px] text-slate-600">.{data.baseDomain}</span>}
            </div>
            <button className="btn-primary" disabled={!value || busy === 'add'} onClick={add}><Plus size={15} />Add</button>
          </div>
        )}
      </div>
    </section>
  );
}
