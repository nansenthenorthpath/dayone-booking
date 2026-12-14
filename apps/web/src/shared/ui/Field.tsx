import { type ReactNode } from 'react';

interface Props {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}

export function Field({ label, hint, error, children }: Props) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && !error && <span className="text-xs text-(--fg-subtle)">{hint}</span>}
      {error && <span className="text-sm text-danger">{error}</span>}
    </label>
  );
}

export const inputClass =
  'h-8 w-full min-w-0 rounded-sm border border-(--line-strong) bg-surface px-2.5 text-sm text-fg placeholder:text-(--fg-subtle) disabled:opacity-50 pointer-coarse:h-11';
