import { useInfiniteQuery } from '@tanstack/react-query';
import { BOOKING_RULES } from '@task-manager/shared';
import { DateTime } from 'luxon';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '../../shared/api/bookings.api';
import { queryKeys } from '../../shared/api/query-keys';
import { bookingStatus } from '../../shared/lib/labels';
import { formatRange } from '../../shared/lib/time';
import { useNow } from '../../shared/lib/useNow';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { ConfirmDialog } from '../../shared/ui/Dialog';
import { EmptyState, ErrorState } from '../../shared/ui/QueryBoundary';
import { SkeletonRows } from '../../shared/ui/Skeleton';
import { useCurrentUser } from '../auth';
import { RescheduleForm } from './RescheduleForm';
import { type CachedBooking, isPendingBooking, useCancelBooking } from './useBookingMutations';

const PAGE_SIZE = 20;

const FIRST_PAGE: string | undefined = undefined;

export function MyBookingsPage() {
  const user = useCurrentUser();
  const [includePast, setIncludePast] = useState(false);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<CachedBooking | null>(null);
  const cancel = useCancelBooking();
  const fromRef = useRef(new Date().toISOString());
  const now = useNow();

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

  const items: CachedBooking[] = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);

  const confirmCancel = () => {
    if (!cancelling) return;
    cancel.mutate(cancelling, { onSettled: () => setCancelling(null) });
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>My bookings</h1>
          <p className="muted">Times are shown in {user.timezone}. You can change or cancel a booking until it starts.</p>
        </div>
        <label className="check">
          <input type="checkbox" checked={includePast} onChange={(e) => setIncludePast(e.target.checked)} />
          Include past and cancelled
        </label>
      </div>

      {query.isPending && <SkeletonRows count={4} height={76} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.isSuccess && items.length === 0 && (
        <EmptyState
          title={includePast ? 'No bookings yet' : 'Nothing coming up'}
          message="Find a room, desk or piece of equipment and pick a time."
          action={
            <Link className="btn btn-primary" to="/">
              Browse resources
            </Link>
          }
        />
      )}

      <ul className="booking-list">
        {items.map((booking) => {
          const pending = isPendingBooking(booking);
          const status = bookingStatus(booking, now, pending);
          const editable = booking.status === 'ACTIVE' && new Date(booking.startAt).getTime() > now && !pending;
          const withinCutoff = new Date(booking.startAt).getTime() - now < BOOKING_RULES.cancelCutoffMinutes * 60_000;
          const start = DateTime.fromISO(booking.startAt, { zone: user.timezone });
          return (
            <li key={booking.id} className={pending ? 'card booking-item-pending' : 'card'}>
              <div className="booking-item">
                <div className="date-tile" aria-hidden="true">
                  {start.toFormat('LLL')}
                  <strong>{start.toFormat('d')}</strong>
                  {start.toFormat('ccc')}
                </div>
                <div className="stack-sm">
                  <div className="row">
                    <h3>{booking.title}</h3>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </div>
                  <p className="muted">
                    <Link to={`/resources/${booking.resourceId}`}>{booking.resourceName}</Link> ·{' '}
                    <span className="mono">{formatRange(booking.startAt, booking.endAt, user.timezone)}</span>
                  </p>
                </div>
                {editable && (
                  <div className="row actions">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setReschedulingId(reschedulingId === booking.id ? null : booking.id)}
                    >
                      {reschedulingId === booking.id ? 'Close' : 'Reschedule'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger-quiet"
                      disabled={withinCutoff}
                      aria-describedby={withinCutoff ? `cutoff-${booking.id}` : undefined}
                      onClick={() => setCancelling(booking)}
                    >
                      Cancel
                    </Button>
                    {withinCutoff && (
                      <span id={`cutoff-${booking.id}`} className="subtle">
                        Starts in under {BOOKING_RULES.cancelCutoffMinutes} min, so it can no longer be cancelled.
                      </span>
                    )}
                  </div>
                )}
              </div>
              {reschedulingId === booking.id && <RescheduleForm booking={booking} user={user} onDone={() => setReschedulingId(null)} />}
            </li>
          );
        })}
      </ul>

      <div ref={sentinel} />
      {isFetchingNextPage && <SkeletonRows count={2} height={76} />}
      {hasNextPage && !isFetchingNextPage && (
        <Button variant="secondary" onClick={() => void fetchNextPage()}>
          Load more
        </Button>
      )}

      <ConfirmDialog
        open={cancelling !== null}
        title="Cancel this booking?"
        confirmLabel="Cancel booking"
        busy={cancel.isPending}
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(null)}
      >
        {cancelling && (
          <>
            <strong>{cancelling.title}</strong> at {cancelling.resourceName},{' '}
            {formatRange(cancelling.startAt, cancelling.endAt, user.timezone)}. The slot becomes free for others straight away and this
            cannot be undone.
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
