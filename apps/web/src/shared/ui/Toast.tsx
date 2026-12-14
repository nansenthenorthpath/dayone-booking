import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

type ToastKind = 'info' | 'error' | 'success';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastApi {
  show: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastApi>({ show: () => undefined });
const TOAST_TONE: Record<string, string> = {
  error: 'border-(--danger-line) border-l-4 border-l-danger',
  success: 'border-(--success-line) border-l-4 border-l-success',
  info: 'border-line border-l-4 border-l-accent',
};

export const TOAST_MS = 5000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => setItems((current) => current.filter((item) => item.id !== id)), []);
  const show = useCallback((message: string, kind: ToastKind = 'info') => {
    nextId.current += 1;
    const id = nextId.current;
    setItems((current) => [...current, { id, kind, message }]);
  }, []);

  const api = useMemo(() => ({ show }), [show]);
  const errors = items.filter((item) => item.kind === 'error');
  const notices = items.filter((item) => item.kind !== 'error');

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed right-4 bottom-4 z-[60] flex max-w-[min(380px,calc(100vw-2rem))] flex-col gap-2">
        <div role="alert" aria-live="assertive" className="flex flex-col gap-2">
          {errors.map((item) => (
            <Toast key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </div>
        <div role="status" aria-live="polite" className="flex flex-col gap-2">
          {notices.map((item) => (
            <Toast key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

function Toast({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(() => onDismiss(item.id), TOAST_MS);
    return () => clearTimeout(timer);
  }, [paused, item.id, onDismiss]);

  return (
    <div
      className={`anim-in flex items-start gap-3 glass rounded-lg py-2.5 pr-2 pl-3 text-sm ${TOAST_TONE[item.kind]}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span>{item.message}</span>
      <button
        type="button"
        className="rounded-sm px-1.5 text-md leading-none text-fg-muted hover:bg-muted"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(item.id)}
      >
        ×
      </button>
    </div>
  );
}

export const useToast = (): ToastApi => useContext(ToastContext);
