import { useSyncExternalStore } from 'react';

export type ThemeChoice = 'light' | 'dark' | 'system';
export type ViewChoice = 'tiles' | 'list';
export type SortChoice = 'name' | 'name-desc' | 'capacity-desc' | 'capacity' | 'type';
export type TimeModeChoice = 'quick' | 'timeline';

export interface Preferences {
  theme: ThemeChoice;
  view: ViewChoice;
  sort: SortChoice;
  timeMode: TimeModeChoice | 'auto';
  reduceMotion: boolean;
  solidSurfaces: boolean;
}

const KEY = 'preferences';

export const DEFAULTS: Preferences = {
  theme: 'system',
  view: 'tiles',
  sort: 'name',
  timeMode: 'auto',
  reduceMotion: false,
  solidSurfaces: false,
};

function read(): Preferences {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Preferences>) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

let current = read();
const listeners = new Set<() => void>();

function apply(prefs: Preferences): void {
  const root = document.documentElement;
  const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.motion = prefs.reduceMotion ? 'reduced' : 'full';
  root.dataset.surfaces = prefs.solidSurfaces ? 'solid' : 'glass';
}

apply(current);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => apply(current));

export function setPreferences(patch: Partial<Preferences>): void {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // storage unavailable: preferences last for this tab only
  }
  apply(current);
  listeners.forEach((listener) => listener());
}

export const resetPreferences = (): void => setPreferences(DEFAULTS);

export const getPreferences = (): Preferences => current;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribe, getPreferences);
}
