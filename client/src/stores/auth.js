import { create } from 'zustand';
import { api } from '../api/client';

const TOKEN = 'epaper_token';
const SA_TOKEN = 'epaper_sa_token'; // the super admin's own session while a newspaper is opened

export const useAuth = create((set, get) => ({
  user: null,
  token: localStorage.getItem(TOKEN),
  checked: false,
  async init() {
    if (!localStorage.getItem(TOKEN)) return set({ checked: true });
    try {
      const { data } = await api.get('/auth/me');
      set({ user: data.user, checked: true });
    } catch {
      localStorage.removeItem(TOKEN);
      set({ user: null, token: null, checked: true });
    }
  },
  async login(email, password, portal = 'app') {
    const { data } = await api.post('/auth/login', { email, password, portal, host: location.hostname });
    localStorage.setItem(TOKEN, data.token);
    localStorage.removeItem(SA_TOKEN);
    set({ user: data.user, token: data.token, checked: true });
    return data.user;
  },
  async register(form) {
    const { data } = await api.post(`/auth/register?host=${encodeURIComponent(location.hostname)}`, form);
    localStorage.setItem(TOKEN, data.token);
    set({ user: data.user, token: data.token, checked: true });
  },
  /** Super admin opens a newspaper account (keeps its own session to come back to). */
  openAs(token, user) {
    if (!localStorage.getItem(SA_TOKEN)) localStorage.setItem(SA_TOKEN, localStorage.getItem(TOKEN));
    localStorage.setItem(TOKEN, token);
    set({ user, token });
  },
  async returnToSuperadmin() {
    const sa = localStorage.getItem(SA_TOKEN);
    localStorage.removeItem(SA_TOKEN);
    if (!sa) return get().logout();
    localStorage.setItem(TOKEN, sa);
    set({ token: sa, checked: false });
    await get().init();
  },
  logout() {
    localStorage.removeItem(TOKEN);
    localStorage.removeItem(SA_TOKEN);
    set({ user: null, token: null });
  },
}));
