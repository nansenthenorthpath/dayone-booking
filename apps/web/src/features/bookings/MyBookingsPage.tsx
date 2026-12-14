import { useInfiniteQuery } from '@tanstack/react-query';
import { BOOKING_RULES } from '@task-manager/shared';
import { MoreHorizontal, Pencil, XCircle } from 'lucide-react';
import { DateTime } from 'luxon';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi } from '../../shared/api/bookings.api';
import { queryKeys } from '../../shared/api/query-keys';
import { t } from '../../shared/i18n';
import { bookingStatus } from '../../shared/lib/labels';
import { formatRange } from '../../shared/lib/time';
import { useNow } from '../../shared/lib/useNow';
import { Badge } from '../../shared/ui/Badge';
import { Button, linkButton } from '../../shared/ui/Button';
import { ResourceTypeIcon } from '../../shared/ui/icons';
import {
  ConfirmDialog,
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
  Sheet,
  Tabs,
  TabsList,
  TabsTrigger,
  Tooltip,
} from '../../shared/ui/overlay';
import { EmptyState, ErrorState } from '../../shared/ui/QueryBoundary';
import { SkeletonRows } from '../../shared/ui/Skeleton';
import { useCurrentUser } from '../auth';
import { RescheduleForm } from './RescheduleForm';
import { type CachedBooking, isPendingBooking, useCancelBooking } from './useBookingMutations';

const PAGE_SIZE = 20;
const FIRST_PAGE: string | undefined = undefined;

type Tab = 'upcoming' | 'past' | 'cancelled';

const TAB_TEXT: Record<Tab, string> = {
  upcoming: 'No upcoming bookings',
  past: 'No past bookings',
  cancelled: 'No cancelled bookings',
};

function dayHeading(iso: string, timezone: string): string {
  const day = DateTime.fromISO(iso, { zone: timezone }).startOf('day');
  const today = DateTime.now().setZone(timezone).startOf('day');
  const diff = Math.round(day.diff(today, 'days').days);
  const prefix = diff === 0 ? 'Today · ' : diff === 1 ? 'Tomorrow · ' : '';
  return `${prefix}${day.toFormat('ccc d LLL')}`;
}

export function MyBookingsPage() {
  const user = useCurrentUser();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [rescheduling, setRescheduling] = useState<CachedBooking | null>(null);
  const [cancelling, setCancelling] = useState<CachedBooking | null>(null);
  const cancel = useCancelBooking();
  const boundary = useRef(new Date().toISOString());
  const now = useNow();

  const query = useInfiniteQuery({
    queryKey: queryKeys.myBookings({ tab }),
    initialPageParam: FIRST_PAGE,
    queryFn: ({ pageParam }) =>
      bookingsApi.listMine({
        limit: PAGE_SIZE,
        cursor: pageParam,
        status: tab === 'cancelled' ? 'CANCELLED' : 'ACTIVE',
        ...(tab === 'upcoming' ? { from: boundary.current } : tab === 'past' ? { to: boundary.current } : {}),
      }),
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
  const groups = useMemo(() => {
    const map = new Map<string, CachedBooking[]>();
    for (const booking of items) {
      const key = dayHeading(booking.startAt, user.timezone);
      map.set(key, [...(map.get(key) ?? []), booking]);
    }
    return [...map.entries()];
  }, [items, user.timezone]);

  const confirmCancel = () => cancelling && cancel.mutate(cancelling, { onSettled: () => setCancelling(null) });

  return (
    <>
      <h1 className="sr-only">{t('My bookings')}</h1>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList label={t('Booking status')}>
          <TabsTrigger value="upcoming">{t('Upcoming')}</TabsTrigger>
          <TabsTrigger value="past">{t('Past')}</TabsTrigger>
          <TabsTrigger value="cancelled">{t('Cancelled')}</TabsTrigger>
        </TabsList>
      </Tabs>

      {query.isPending && <SkeletonRows count={3} height={52} />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.isSuccess && items.length === 0 && (
        <EmptyState
          title={t(TAB_TEXT[tab])}
          action={
            tab === 'upcoming' ? (
              <Link className={linkButton({ variant: 'primary' })} to="/">
                {t('Browse resources')}
              </Link>
            ) : undefined
          }
        />
      )}

      {groups.map(([heading, bookings]) => (
        <section key={heading} aria-label={heading}>
          <h2 className="sticky top-12 z-10 border-b border-line bg-bg py-1.5 text-xs font-medium text-fg-muted">{heading}</h2>
          <ul className="divide-y divide-line">
            {bookings.map((booking) => {
              const pending = isPendingBooking(booking);
              const status = bookingStatus(booking, now, pending);
              const editable = booking.status === 'ACTIVE' && new Date(booking.startAt).getTime() > now && !pending;
              const withinCutoff = new Date(booking.startAt).getTime() - now < BOOKING_RULES.cancelCutoffMinutes * 60_000;
              return (
                <li key={booking.id} className={pending ? 'anim-pulse flex items-center gap-4 py-3' : 'flex items-center gap-4 py-3'}>
                  <span className="w-28 shrink-0 font-mono text-sm tabular-nums">
                    {formatRange(booking.startAt, booking.endAt, user.timezone).split(', ')[1]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{booking.title}</p>
                    <Link to={`/resources/${booking.resourceId}`} className="inline-flex items-center gap-1.5 text-fg-muted hover:text-fg">
                      <ResourceTypeIcon type="ROOM" className="size-3.5" /> {booking.resourceName}
                    </Link>
                  </div>
                  <Badge tone={status.tone}>{status.label}</Badge>
                  {editable && (
                    <Menu>
                      <MenuTrigger asChild>
                        <Button variant="icon" aria-label={`Actions for ${booking.title}`}>
                          <MoreHorizontal aria-hidden />
                        </Button>
                      </MenuTrigger>
                      <MenuContent>
                        <MenuItem onSelect={() => setRescheduling(booking)}>
                          <Pencil aria-hidden /> Reschedule
                        </MenuItem>
                        {withinCutoff ? (
                          <Tooltip
                            label={`Starts in under ${BOOKING_RULES.cancelCutoffMinutes} minutes, so it can no longer be cancelled.`}
                          >
                            <div>
                              <MenuItem disabled className="text-danger">
                                <XCircle aria-hidden /> Cancel booking
                              </MenuItem>
                            </div>
                          </Tooltip>
                        ) : (
                          <MenuItem className="text-danger" onSelect={() => setCancelling(booking)}>
                            <XCircle aria-hidden /> Cancel booking
                          </MenuItem>
                        )}
                      </MenuContent>
                    </Menu>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <div ref={sentinel} />
      {isFetchingNextPage && <SkeletonRows count={3} height={52} />}
      {hasNextPage && !isFetchingNextPage && (
        <Button className="self-start" onClick={() => void fetchNextPage()}>
          {t('Load more')}
        </Button>
      )}

      <ConfirmDialog
        open={cancelling !== null}
        title={t('Cancel this booking?')}
        confirmLabel={t('Cancel booking')}
        busy={cancel.isPending}
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(null)}
      >
        {cancelling && (
          <>
            {cancelling.title} at {cancelling.resourceName}, {formatRange(cancelling.startAt, cancelling.endAt, user.timezone)}. The slot
            becomes free right away.
          </>
        )}
      </ConfirmDialog>

      <Sheet
        open={rescheduling !== null}
        onOpenChange={(open) => !open && setRescheduling(null)}
        title={t('Reschedule')}
        description={rescheduling?.resourceName}
      >
        {rescheduling && <RescheduleForm booking={rescheduling} user={user} onDone={() => setRescheduling(null)} />}
      </Sheet>
    </>
  );
}
