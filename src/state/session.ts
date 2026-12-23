import { create } from 'zustand';
import type { Limits } from '../domain/picks';

/** Tonight's limits. Not persisted: a forgotten "under ₹15" would quietly hide recipes. */
interface SessionStore extends Limits {
  setLimits: (patch: Partial<Limits>) => void;
  /** the cooking page has reached its finish screen (the shell hides its chrome) */
  finished: boolean;
  setFinished: (on: boolean) => void;
  toast: string;
  say: (message: string) => void;
}

let timer: ReturnType<typeof setTimeout>;

export const useSession = create<SessionStore>()((set) => ({
  budget: null,
  time: null,
  mood: null,
  setLimits: (patch) => set(patch),
  finished: false,
  setFinished: (finished) => set({ finished }),
  toast: '',
  say: (toast) => {
    clearTimeout(timer);
    set({ toast });
    timer = setTimeout(() => set({ toast: '' }), 2400);
  },
}));
