import { create } from 'zustand';

let nextId = 1;
export const useUI = create((set, get) => ({
  toasts: [],
  confirmState: null,
  toast(message, type = 'info', ms = 3800) {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    if (ms) setTimeout(() => get().dismiss(id), ms);
    return id;
  },
  dismiss(id) {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
  confirm(opts) {
    return new Promise((resolve) => set({ confirmState: { title: 'Are you sure?', confirmText: 'Confirm', danger: false, ...opts, resolve } }));
  },
  closeConfirm(result) {
    get().confirmState?.resolve(result);
    set({ confirmState: null });
  },
}));

export const toast = {
  success: (m) => useUI.getState().toast(m, 'success'),
  error: (m) => useUI.getState().toast(m, 'error', 6500),
  info: (m) => useUI.getState().toast(m, 'info'),
  warn: (m) => useUI.getState().toast(m, 'warning', 6000),
};
export const confirmDialog = (opts) => useUI.getState().confirm(opts);
