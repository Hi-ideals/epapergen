import axios from 'axios';

export const api = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || ''}/api`, timeout: 300000 });

api.interceptors.request.use((cfg) => {
  const token = localStorage.getItem('epaper_token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    const st = err.response?.status;
    const msg = err.response?.data?.error || '';
    const isSa = location.pathname.startsWith('/superadmin');
    const loginPath = isSa ? '/superadmin/login' : '/login';
    // expired session, or an account the super admin has just deactivated
    if ((st === 401 && !err.config.url.startsWith('/auth/login')) || (st === 403 && /deactivated/i.test(msg))) {
      localStorage.removeItem('epaper_token');
      if (st === 403) sessionStorage.setItem('epaper_login_msg', msg);
      if (!location.pathname.endsWith('/login')) location.assign(loginPath);
    }
    return Promise.reject(err);
  },
);

export function errorMessage(err, fallback = 'Something went wrong') {
  const d = err?.response?.data;
  if (d?.details?.length) return `${d.error}: ${d.details.map((x) => `${x.path ? `${x.path} – ` : ''}${x.message}`).join('; ')}`;
  if (d?.error) return d.error;
  const st = err?.response?.status;
  // 502/503/504 come from the Vite dev proxy when the backend (server folder) is not running
  if (err?.code === 'ERR_NETWORK' || ((st === 502 || st === 503 || st === 504) && !d?.error)) {
    return 'Cannot reach the backend server. Start it in a terminal: cd server, then npm run dev (and make sure MySQL is running). Check that VITE_API_PROXY in client\\.env uses the same port as PORT in server\\.env.';
  }
  return err?.message || fallback;
}

/** Absolute URL for server-hosted assets (uploads) when VITE_API_URL points elsewhere. */
export const assetUrl = (u) => (!u || /^https?:|^data:/.test(u) ? u : `${import.meta.env.VITE_API_URL || ''}${u}`);

export async function downloadFile(url, fallbackName) {
  const res = await api.get(url.replace(/^\/api/, ''), { responseType: 'blob' });
  const cd = res.headers['content-disposition'] || '';
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  const name = m ? decodeURIComponent(m[1]) : fallbackName;
  const href = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 5000);
}
