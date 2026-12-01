import { create } from 'zustand';

const KEY = 'guard_actor';

const read = () => {
  try { return localStorage.getItem(KEY) || ''; } catch (_) { return ''; }
};

export const useGuardStore = create((set, get) => ({
  actor: read(),
  setActor: (actor) => {
    const v = actor.trim();
    try { localStorage.setItem(KEY, v); } catch (_) { /* storage unavailable */ }
    set({ actor: v });
  },
  prompt: null,
  askActor: () => {
    if (get().actor) return Promise.resolve(get().actor);
    return get().openPrompt(false);
  },
  changeActor: () => get().openPrompt(true),
  openPrompt: (change) => new Promise((resolve, reject) => {
    get().prompt?.reject(new Error('replaced'));
    set({ prompt: { resolve, reject, change } });
  }),
  reporting: null,
  setReporting: (reporting) => set({ reporting }),
  leaveGuard: null,
  setLeaveGuard: (leaveGuard) => set({ leaveGuard }),
  pendingNav: null,
  requestNav: (pendingNav) => set({ pendingNav }),
  closePrompt: (value) => {
    const p = get().prompt;
    if (value) get().setActor(value);
    set({ prompt: null });
    if (p) (value ? p.resolve(value.trim()) : p.reject(new Error('cancelled')));
  },
  palette: false,
  setPalette: (palette) => set({ palette }),
  shortcuts: false,
  setShortcuts: (shortcuts) => set({ shortcuts }),
}));
