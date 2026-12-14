import { type UseQueryResult } from '@tanstack/react-query';
import { type ReactNode } from 'react';
import { toApiError } from '../api/errors';
import { t } from '../i18n';
import { Button } from './Button';
import { SkeletonRows } from './Skeleton';

export function EmptyState({ title, message, action }: { title: string; message?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 px-4 py-16 text-center">
      <p className="font-medium">{title}</p>
      {message && <p className="max-w-sm text-fg-muted">{message}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-lg border border-(--danger-line) bg-danger-soft p-3 text-danger"
    >
      <p>{toApiError(error).message}</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          {t('Retry')}
        </Button>
      )}
    </div>
  );
}

interface Props<T> {
  query: UseQueryResult<T>;
  loading?: ReactNode;
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  children: (data: T) => ReactNode;
}

export function QueryBoundary<T>({ query, loading = <SkeletonRows />, isEmpty, empty, children }: Props<T>) {
  if (query.isPending) return <>{loading}</>;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (empty && isEmpty?.(query.data)) return <>{empty}</>;
  return <>{children(query.data)}</>;
}
