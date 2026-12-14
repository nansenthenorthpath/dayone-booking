import { useInfiniteQuery } from '@tanstack/react-query';
import type { Booking } from '@task-manager/api-types';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bookingsApi } from '../../shared/api/bookings.api';
import { queryKeys } from '../../shared/api/query-keys';
import { formatRange } from '../../shared/lib/time';
import { useNow } from '../../shared/lib/useNow';
import { EmptyState, ErrorState, Loading } from '../../shared/ui/QueryBoundary';
import { useCurrentUser } from '../auth';
import { RescheduleForm } from './RescheduleForm';
import { isPendingBooking, useCancelBooking } from './useBookingMutations';

const PAGE_SIZE = 20;

const FIRST_PAGE: string | undefined = undefined;

export function MyBookingsPage() {
  const user = useCurrentUser();
  const [includePast, setIncludePast] = useState(false);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const cancel = useCancelBooking();
  const fromRef = useRef(new Date().toISOString());

  const query = useInfiniteQuery({
    queryKey: queryKeys.myBookings({ includePast }),
    initialPageParam: FIRST_PAGE,
    queryFn: ({ pageParam }) =>
      bookingsApi.listMine({ limit: PAGE_SIZE, cursor: pageParam, from: includePast ? undefined : fromRef.current }),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const sentinel = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage) return;
    const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && !isFetchingNextPage && void fetchNextPage());
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const items = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
  const now = useNow();

  return (
    <section>
      <h1>My bookings</h1>
      <label>
        <input type="checkbox" checked={includePast} onChange={(e) => setIncludePast(e.target.checked)} /> Show past and cancelled history
      </label>

      {query.isPending && <Loading />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.isSuccess && items.length === 0 && <EmptyState message="You have no bookings yet." />}

      <ul className="list">
        {items.map((booking) => (
          <li key={booking.id} className="card">
            <BookingRow booking={booking} timezone={user.timezone} />
            {booking.status === 'ACTIVE' && new Date(booking.startAt).getTime() > now && !isPendingBooking(booking) && (
              <div className="actions">
                <button onClick={() => setReschedulingId(reschedulingId === booking.id ? null : booking.id)}>Reschedule</button>
                <button disabled={cancel.isPending && cancel.variables?.id === booking.id} onClick={() => cancel.mutate(booking)}>
                  Cancel
                </button>
              </div>
            )}
            {reschedulingId === booking.id && <RescheduleForm booking={booking} user={user} onDone={() => setReschedulingId(null)} />}
          </li>
        ))}
      </ul>

      <div ref={sentinel} />
      {isFetchingNextPage && <Loading label="Loading more…" />}
      {hasNextPage && !isFetchingNextPage && <button onClick={() => void fetchNextPage()}>Load more</button>}
    </section>
  );
}

function BookingRow({ booking, timezone }: { booking: Booking; timezone: string }) {
  return (
    <div>
      <strong>{booking.title}</strong> — {booking.resourceName}
      <div className="muted">
        {formatRange(booking.startAt, booking.endAt, timezone)} ·{' '}
        <span className={`status status-${booking.status.toLowerCase()}`}>{booking.status}</span>
      </div>
    </div>
  );
}
