import { cn } from '../lib/cn';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('size-7 shrink-0', className)} aria-hidden>
      <rect width="64" height="64" rx="16" className="fill-accent" />
      <path fill="var(--accent-contrast)" fillRule="evenodd" d="M20 16h13a16 16 0 0 1 0 32H20Zm8 8v16h5a8 8 0 0 0 0-16Z" />
      <circle cx="46" cy="18" r="4" fill="var(--accent-contrast)" fillOpacity=".55" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <LogoMark />
      DayOne
    </span>
  );
}
