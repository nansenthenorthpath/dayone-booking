import { setPreferences, usePreferences } from './preferences';
import { smoothly } from './smoothly';

export type Theme = 'light' | 'dark';

export function useTheme() {
  const { theme } = usePreferences();
  const resolved: Theme = theme === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme;
  const toggle = () => smoothly(() => setPreferences({ theme: resolved === 'dark' ? 'light' : 'dark' }));
  return { theme: resolved, toggle };
}
