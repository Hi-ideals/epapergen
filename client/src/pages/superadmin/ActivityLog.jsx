import { useEffect, useState } from 'react';
import { api, errorMessage } from '../../api/client';
import { toast } from '../../stores/ui';
import { PageHead } from './SuperLayout';

/** "Chrome · Windows" from a user agent string */
function browserOf(ua = '') {
  if (!ua) return '';
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : /curl|node|axios/i.test(ua) ? 'Script' : '';
  const o = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return [b, o].filter(Boolean).join(' · ');
}

export default function ActivityLog() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  useEffect(() => { api.get('/superadmin/activity?limit=400').then((r) => setRows(r.data)).catch((e) => toast.error(errorMessage(e))); }, []);
  const list = rows.filter((r) => !q || `${r.action} ${r.user_name} ${r.newspaper_name} ${r.ip_address || ''}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHead title="Activity" subtitle="What happened on the platform — sign-ins, plan changes, editions, exports"><input className="input !w-72" placeholder="Filter by action, name or IP…" value={q} onChange={(e) => setQ(e.target.value)} /></PageHead>
      <div className="p-8">
        <div className="sa-card sa-card-static overflow-hidden">
          <table className="grad-table text-left text-[14px]">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>IP address</th><th>Details</th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap py-2.5 pr-3 text-slate-600">{new Date(r.created_at).toLocaleString('en-IN')}</td>
                  <td className="whitespace-nowrap pr-4">{r.user_name || '—'}{r.role === 'superadmin' ? <span className="ml-1 rounded bg-amber-100 px-1 text-[11px] font-bold text-amber-800">SUPER</span> : r.newspaper_name ? <span className="block text-[12px] text-slate-600">{r.newspaper_name}</span> : null}</td>
                  <td className="whitespace-nowrap pr-4 font-mono text-[12.5px] text-slate-700">{r.action}</td>
                  <td className="whitespace-nowrap pr-3">{r.ip_address ? <span title={r.user_agent || ''} className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-indigo-50 to-fuchsia-50 px-2.5 py-0.5 font-mono text-[12.5px] font-semibold text-indigo-700 ring-1 ring-indigo-200">{r.ip_address}<span className="font-sans font-normal text-slate-600">{browserOf(r.user_agent)}</span></span> : <span className="text-slate-300">—</span>}</td>
                  <td className="max-w-[420px] truncate text-slate-600">{r.details ? JSON.stringify(r.details) : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
