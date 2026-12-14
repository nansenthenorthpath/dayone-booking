import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { BOOKING_STATUSES } from '@task-manager/shared';
import { useSearchParams } from 'react-router-dom';
import { bookingsApi } from '../../shared/api/bookings.api';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { bookingStatus } from '../../shared/lib/labels';
import { formatRange, zoneName } from '../../shared/lib/time';
import { oneOf } from '../../shared/lib/url-params';
import { useNow } from '../../shared/lib/useNow';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { inputClass } from '../../shared/ui/Field';
import { EmptyState, ErrorState } from '../../shared/ui/QueryBoundary';
import { SkeletonRows } from '../../shared/ui/Skeleton';
import { Table } from '../../shared/ui/Table';
import { useCurrentUser } from '../auth';

const PAGE_SIZE = 25;

const dayStart = (date: string | undefined) => (date ? new Date(`${date}T00:00:00`).toISOString() : undefined);

const FIRST_PAGE: string | undefined = undefined;

export function AdminBookingsPage() {
  const user = useCurrentUser();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const filters = {
    resourceId: params.get('resourceId') ?? undefined,
    userId: params.get('userId') ?? undefined,
    status: oneOf(params.get('status'), BOOKING_STATUSES),
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
  };

  const resources = useQuery({
    queryKey: queryKeys.resources({ includeInactive: true }),
    queryFn: () => resourcesApi.list({ includeInactive: true }),
  });
  const query = useInfiniteQuery({
    queryKey: queryKeys.adminBookings(filters),
    initialPageParam: FIRST_PAGE,
    queryFn: ({ pageParam }) =>
      bookingsApi.listAll({ limit: PAGE_SIZE, cursor: pageParam, ...filters, from: dayStart(filters.from), to: dayStart(filters.to) }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const setFilter = (key: keyof typeof filters, value: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Bookings</h1>
          <p className="text-fg-muted">Every booking across resources, newest start first. Times in {zoneName(user.timezone)}.</p>
        </div>
        {[...params.keys()].length > 0 && (
          <Button variant="ghost" onClick={() => setParams({})}>
            Clear filters
          </Button>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={inputClass + ' !w-auto'}
          aria-label="Resource"
          value={filters.resourceId ?? ''}
          onChange={(e) => setFilter('resourceId', e.target.value)}
        >
          <option value="">All resources</option>
          {resources.data?.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <input
          className={inputClass + ' !w-44'}
          placeholder="User ID"
          aria-label="User ID"
          value={filters.userId ?? ''}
          onChange={(e) => setFilter('userId', e.target.value.trim())}
        />
        <select
          className={inputClass + ' !w-auto'}
          aria-label="Status"
          value={filters.status ?? ''}
          onChange={(e) => setFilter('status', e.target.value)}
        >
          <option value="">Any status</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === 'ACTIVE' ? 'Active' : 'Cancelled'}
            </option>
          ))}
        </select>
        <input
          className={inputClass + ' !w-auto'}
          type="date"
          aria-label="From"
          value={filters.from ?? ''}
          onChange={(e) => setFilter('from', e.target.value)}
        />
        <input
          className={inputClass + ' !w-auto'}
          type="date"
          aria-label="To"
          value={filters.to ?? ''}
          onChange={(e) => setFilter('to', e.target.value)}
        />
      </div>

      {query.isPending && <SkeletonRows count={8} height={40} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.isSuccess && items.length === 0 && <EmptyState title="No bookings match" message="Widen the dates or clear a filter." />}
      {items.length > 0 && (
        <Table label="Bookings">
          <thead>
            <tr>
              <th>When</th>
              <th>Resource</th>
              <th>User</th>
              <th>Title</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((b) => (
              <tr key={b.id}>
                <td className="font-mono text-xs">{formatRange(b.startAt, b.endAt, user.timezone)}</td>
                <td>{b.resourceName}</td>
                <td>{b.userEmail}</td>
                <td>{b.title}</td>
                <td>
                  <Badge tone={bookingStatus(b, now).tone}>{bookingStatus(b, now).label}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {query.hasNextPage && (
        <Button className="self-start" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </Button>
      )}
    </>
  );
}
