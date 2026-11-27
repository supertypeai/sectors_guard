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
    return new Promise((resolve, reject) => set({ prompt: { resolve, reject } }));
  },
  changeActor: () => new Promise((resolve, reject) => set({ prompt: { resolve, reject, change: true } })),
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
