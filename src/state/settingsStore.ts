import { create } from 'zustand';
import type { BuiltinCodelist } from '../core/api/builtinCodelists';

const STORAGE_KEY = 'dsd_user_codelists';

function loadFromStorage(): BuiltinCodelist[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as BuiltinCodelist[]) : [];
  } catch {
    return [];
  }
}

function saveToStorage(codelists: BuiltinCodelist[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(codelists));
  } catch {
    // quota exceeded or unavailable — ignore
  }
}

interface SettingsState {
  userCodelists: BuiltinCodelist[];
  addUserCodelists: (codelists: BuiltinCodelist[]) => void;
  removeUserCodelist: (id: string) => void;
  replaceUserCodelist: (id: string, cl: BuiltinCodelist) => void;
  clearUserCodelists: () => void;
}

export const useSettings = create<SettingsState>()((set) => ({
  userCodelists: loadFromStorage(),

  addUserCodelists: (incoming) =>
    set((s) => {
      // Merge: replace existing by id, append new
      const map = new Map(s.userCodelists.map((c) => [c.id, c]));
      for (const cl of incoming) map.set(cl.id, cl);
      const next = Array.from(map.values());
      saveToStorage(next);
      return { userCodelists: next };
    }),

  removeUserCodelist: (id) =>
    set((s) => {
      const next = s.userCodelists.filter((c) => c.id !== id);
      saveToStorage(next);
      return { userCodelists: next };
    }),

  replaceUserCodelist: (id, cl) =>
    set((s) => {
      const next = s.userCodelists.map((c) => (c.id === id ? cl : c));
      saveToStorage(next);
      return { userCodelists: next };
    }),

  clearUserCodelists: () => {
    saveToStorage([]);
    set({ userCodelists: [] });
  },
}));
