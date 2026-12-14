import { type ReactNode } from 'react';
import { cn } from '../lib/cn';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const TONES: Record<BadgeTone, string> = {
  neutral: 'border-line bg-muted text-fg-muted',
  accent: 'border-(--accent-soft-line) bg-accent-soft text-accent',
  success: 'border-(--success-line) bg-success-soft text-success',
  warning: 'border-transparent bg-(--warning-soft) text-(--warning)',
  danger: 'border-(--danger-line) bg-danger-soft text-danger',
};

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-xs font-medium', TONES[tone])}>
      {children}
    </span>
  );
}
