import { type ReactNode } from 'react';

export function Table({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto rounded-lg border border-line bg-surface [&_td]:whitespace-nowrap [&_td]:border-b [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_th]:sticky [&_th]:top-0 [&_th]:whitespace-nowrap [&_th]:border-b [&_th]:border-line [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:font-medium [&_th]:text-fg-muted [&_tr:last-child_td]:border-b-0 [&_td.num]:text-right [&_td.num]:tabular-nums [&_th.num]:text-right"
    >
      <table className="w-full border-collapse text-sm">{children}</table>
    </div>
  );
}
