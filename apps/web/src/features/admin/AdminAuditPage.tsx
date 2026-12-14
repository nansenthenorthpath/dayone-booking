import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { DateTime } from 'luxon';
import { auditApi } from '../../shared/api/audit.api';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Tooltip } from '../../shared/ui/overlay';
import { EmptyState, ErrorState } from '../../shared/ui/QueryBoundary';
import { SkeletonRows } from '../../shared/ui/Skeleton';

const FIRST_PAGE: string | undefined = undefined;

export function AdminAuditPage() {
  const query = useInfiniteQuery({
    queryKey: ['audit'],
    initialPageParam: FIRST_PAGE,
    queryFn: ({ pageParam }) => auditApi.list({ limit: 30, cursor: pageParam }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <div>
        <h1 className="text-xl font-semibold">Audit</h1>
        <p className="text-fg-muted">Every change with who made it, newest first.</p>
      </div>
      {query.isPending && <SkeletonRows count={8} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.isSuccess && items.length === 0 && <EmptyState title="No audit entries yet" />}
      <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
        {items.map((entry) => {
          const when = DateTime.fromISO(entry.createdAt);
          return (
            <li key={entry.id} className="px-3 py-2">
              <details>
                <summary className="flex cursor-pointer list-none items-center gap-3">
                  <span className="grid size-6 place-items-center rounded-full bg-muted text-xs font-medium" aria-hidden="true">
                    {entry.actorId ? entry.actorId.slice(0, 2).toUpperCase() : 'SY'}
                  </span>
                  <Badge tone="accent">{entry.action.toLowerCase().replaceAll('_', ' ')}</Badge>
                  <span className="text-fg-muted">{entry.entity.toLowerCase()}</span>
                  <Tooltip label={when.toFormat('ccc d LLL yyyy, HH:mm:ss')}>
                    <span className="ml-auto text-xs text-(--fg-subtle)">{when.toRelative()}</span>
                  </Tooltip>
                  <ChevronDown className="size-4 text-(--fg-subtle)" aria-hidden />
                </summary>
                <pre className="mt-2 overflow-x-auto rounded-sm bg-muted p-2 font-mono text-xs">
                  {JSON.stringify(entry.payload, null, 2)}
                </pre>
              </details>
            </li>
          );
        })}
      </ul>
      {query.hasNextPage && (
        <Button variant="secondary" className="self-start" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </>
  );
}
