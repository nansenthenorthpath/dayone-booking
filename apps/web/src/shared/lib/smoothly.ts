import { flushSync } from 'react-dom';

type Transitionable = Document & { startViewTransition?: (update: () => void) => unknown };

export function smoothly(update: () => void): void {
  const doc: Transitionable = document;
  if (
    !doc.startViewTransition ||
    document.documentElement.dataset.motion === 'reduced' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    update();
    return;
  }
  doc.startViewTransition(() => flushSync(update));
}
