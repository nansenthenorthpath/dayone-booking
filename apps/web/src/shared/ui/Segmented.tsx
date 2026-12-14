import { cn } from '../lib/cn';
import { Sliding } from './Sliding';

interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (value: T) => void;
  className?: string;
}

export function Segmented<T extends string>({ label, value, options, onChange, className }: Props<T>) {
  return (
    <Sliding
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex h-10 items-center rounded-full border border-(--glass-line) bg-(--bg)/50 p-1 pointer-coarse:h-12',
        className,
      )}
      indicatorClassName="bg-accent"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative z-10 inline-flex h-8 items-center justify-center rounded-full px-3 text-sm whitespace-nowrap text-fg-muted hover:text-fg pointer-coarse:h-10',
            value === option.value && 'font-medium text-(--accent-contrast) hover:text-(--accent-contrast)',
          )}
        >
          {option.label}
        </button>
      ))}
    </Sliding>
  );
}
