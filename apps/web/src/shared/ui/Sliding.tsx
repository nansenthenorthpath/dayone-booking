import { type ElementType, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ACTIVE = '[aria-current="page"], [aria-pressed="true"]';

interface Props {
  as?: ElementType;
  className?: string;
  indicatorClassName?: string;
  children: ReactNode;
  [attribute: string]: unknown;
}

export function Sliding({ as: Tag = 'div', className, indicatorClassName, children, ...rest }: Props) {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      const active = root.querySelector<HTMLElement>(ACTIVE);
      const next = active ? { x: active.offsetLeft, y: active.offsetTop, w: active.offsetWidth, h: active.offsetHeight } : null;
      setBox((prev) => (prev && next && prev.x === next.x && prev.y === next.y && prev.w === next.w && prev.h === next.h ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    const frame = requestAnimationFrame(() => setReady(true));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });

  return (
    <Tag ref={ref} className={cn('relative', className)} {...rest}>
      {box && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-0 left-0 rounded-full bg-(--glass-hi) shadow-sm',
            ready &&
              'motion-safe:transition-[transform,width,height] motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.34,1.3,0.64,1)]',
            indicatorClassName,
          )}
          style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }}
        />
      )}
      {children}
    </Tag>
  );
}
