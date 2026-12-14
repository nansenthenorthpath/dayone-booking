import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { BOOKING_STATUSES } from '@task-manager/shared';
import { useSearchParams } from 'react-router-dom';
import { bookingsApi } from '../../shared/api/bookings.api';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { formatRange } from '../../shared/lib/time';
import { oneOf } from '../../shared/lib/url-params';
import { EmptyState, ErrorState, Loading } from '../../shared/ui/QueryBoundary';
import { useCurrentUser } from '../auth';

const PAGE_SIZE = 25;

const dayStart = (date: string | undefined) => (date ? new Date(`${date}T00:00:00`).toISOString() : undefined);

const FIRST_PAGE: string | undefined = undefined;

export function AdminBookingsPage() {
  const user = useCurrentUser();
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
    <section>
      <h1>All bookings</h1>
      <div className="filters">
        <select aria-label="Resource" value={filters.resourceId ?? ''} onChange={(e) => setFilter('resourceId', e.target.value)}>
          <option value="">All resources</option>
          {resources.data?.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <input
          placeholder="User ID"
          aria-label="User ID"
          value={filters.userId ?? ''}
          onChange={(e) => setFilter('userId', e.target.value.trim())}
        />
        <select aria-label="Status" value={filters.status ?? ''} onChange={(e) => setFilter('status', e.target.value)}>
          <option value="">Any status</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input type="date" aria-label="From" value={filters.from ?? ''} onChange={(e) => setFilter('from', e.target.value)} />
        <input type="date" aria-label="To" value={filters.to ?? ''} onChange={(e) => setFilter('to', e.target.value)} />
      </div>

      {query.isPending && <Loading />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.isSuccess && items.length === 0 && <EmptyState message="No bookings match the filters." />}
      {items.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>When ({user.timezone})</th>
              <th>Resource</th>
              <th>User</th>
              <th>Title</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((b) => (
              <tr key={b.id}>
                <td>{formatRange(b.startAt, b.endAt, user.timezone)}</td>
                <td>{b.resourceName}</td>
                <td>{b.userEmail}</td>
                <td>{b.title}</td>
                <td>{b.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {query.hasNextPage && (
        <button disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
          {query.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </button>
      )}
    </section>
  );
}
