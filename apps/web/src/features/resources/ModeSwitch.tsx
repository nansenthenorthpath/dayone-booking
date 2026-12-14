import { Clock, Rows3 } from 'lucide-react';
import { t } from '../../shared/i18n';
import { cn } from '../../shared/lib/cn';
import { setPreferences, usePreferences } from '../../shared/lib/preferences';
import { smoothly } from '../../shared/lib/smoothly';
import { Sliding } from '../../shared/ui/Sliding';

export type TimeMode = 'quick' | 'timeline';

export function useTimeMode(): [TimeMode, (mode: TimeMode) => void] {
  const { timeMode } = usePreferences();
  const mode: TimeMode = timeMode === 'auto' ? (window.innerWidth < 640 ? 'quick' : 'timeline') : timeMode;
  return [mode, (next) => smoothly(() => setPreferences({ timeMode: next }))];
}

const OPTIONS = [
  { value: 'quick', label: 'Quick pick', Icon: Clock },
  { value: 'timeline', label: 'Timeline', Icon: Rows3 },
] as const;

export function ModeSwitch({ mode, onChange }: { mode: TimeMode; onChange: (mode: TimeMode) => void }) {
  return (
    <Sliding
      role="group"
      aria-label={t('Choose time by')}
      className="glass inline-flex h-10 items-center rounded-full p-1 pointer-coarse:h-12"
      indicatorClassName="bg-accent"
    >
      {OPTIONS.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={mode === value}
          onClick={() => onChange(value)}
          className={cn(
            'relative z-10 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs text-fg-muted pointer-coarse:h-10',
            mode === value && 'font-medium text-(--accent-contrast)',
          )}
        >
          <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />
          {t(label)}
        </button>
      ))}
    </Sliding>
  );
}
