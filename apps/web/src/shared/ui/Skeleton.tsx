import { type CSSProperties } from 'react';
import { cn } from '../lib/cn';

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <span aria-hidden="true" className={cn('anim-pulse block rounded-sm bg-muted', className)} style={style} />;
}

export function SkeletonCards({ count = 8 }: { count?: number }) {
  return (
    <ul aria-busy="true" aria-label="Loading" className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3">
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-3/4" />
          <Skeleton className="h-3 w-1/3" />
        </li>
      ))}
    </ul>
  );
}

export function SkeletonRows({ count = 5, height = 44 }: { count?: number; height?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-2">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="w-full rounded-lg" style={{ height }} />
      ))}
    </div>
  );
}

export function SkeletonSlots() {
  return (
    <div aria-busy="true" aria-label="Loading slots" className="flex flex-col gap-px">
      {Array.from({ length: 12 }, (_, i) => (
        <Skeleton key={i} className="h-5 w-full" />
      ))}
    </div>
  );
}
