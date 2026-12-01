import { create } from 'zustand';
import { db } from '../db/db';
import { DEFAULT_SETTINGS, type Settings } from '../db/types';

interface SettingsStore {
  settings: Settings;
  loaded: boolean;
  load: () => Promise<void>;
  update: (patch: Partial<Settings>) => Promise<void>;
}

export const useSettings = create<SettingsStore>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,
  load: async () => {
    const row = await db.meta.get('settings');
    const stored = (row?.value ?? {}) as Partial<Settings> & { typingMode?: boolean };
    // migration: the old boolean `typingMode` became `answerMode`
    if (!stored.answerMode && stored.typingMode) stored.answerMode = 'typing';
    delete stored.typingMode;
    set({ settings: { ...DEFAULT_SETTINGS, ...stored }, loaded: true });
  },
  update: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    await db.meta.put({ key: 'settings', value: next });
  },
}));

/** Applies theme + typography settings to the document root. */
export function applySettingsToDocument(s: Settings) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const dark = s.theme === 'dark' || (s.theme === 'system' && prefersDark);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.style.setProperty('--font-scale', String(s.fontScale));
  root.style.setProperty('--letter-spacing', `${s.letterSpacing}em`);
  root.style.setProperty('--line-height', String(s.lineHeight));
  root.dataset.animations = s.animations ? 'on' : 'off';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0f172a' : '#f8fafc');
}
