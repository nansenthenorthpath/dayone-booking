import { type UseQueryResult } from '@tanstack/react-query';
import { type ReactNode } from 'react';
import { toApiError } from '../api/errors';

export const Loading = ({ label = 'Loading…' }: { label?: string }) => (
  <p role="status" aria-live="polite">
    {label}
  </p>
);

export const EmptyState = ({ message }: { message: string }) => <p className="muted">{message}</p>;

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="error-box">
      <p>{toApiError(error).message}</p>
      {onRetry && <button onClick={onRetry}>Try again</button>}
    </div>
  );
}

interface Props<T> {
  query: UseQueryResult<T>;
  isEmpty?: (data: T) => boolean;
  emptyMessage?: string;
  children: (data: T) => ReactNode;
}

/** Renders the loading / error / empty states every screen needs, then the content. */
export function QueryBoundary<T>({ query, isEmpty, emptyMessage = 'Nothing here yet.', children }: Props<T>) {
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (isEmpty?.(query.data)) return <EmptyState message={emptyMessage} />;
  return <>{children(query.data)}</>;
}
