import { useQuery } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { BOOKING_RULES } from '@task-manager/shared';
import { Clock, Globe, Users } from 'lucide-react';
import { DateTime } from 'luxon';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { bookingsApi } from '../../shared/api/bookings.api';
import { toApiError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { t } from '../../shared/i18n';
import { RESOURCE_TYPE_LABEL } from '../../shared/lib/labels';
import { formatRange, formatTime, todayIn, zoneName } from '../../shared/lib/time';
import { useNow } from '../../shared/lib/useNow';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { Calendar } from '../../shared/ui/Calendar';
import { ResourceTypeIcon } from '../../shared/ui/icons';
import { Sheet } from '../../shared/ui/overlay';
import { EmptyState, QueryBoundary } from '../../shared/ui/QueryBoundary';
import { Skeleton, SkeletonSlots } from '../../shared/ui/Skeleton';
import { StatusPage } from '../../shared/ui/StatusPage';
import { useToast } from '../../shared/ui/Toast';
import { useCurrentUser } from '../auth';
import { BookingForm, MAX_SLOTS_PER_BOOKING } from '../bookings';
import { DayGrid, GridLegend } from './DayGrid';
import { ModeSwitch, useTimeMode } from './ModeSwitch';
import { nextFree, TimePicker } from './TimePicker';
import { useSlotEvents } from './useSlotEvents';
import { type RangeProblem, useSlotSelection } from './useSlotSelection';

const PROBLEM_TEXT: Record<RangeProblem, string> = {
  blocked: 'That range runs into a booked slot.',
  'too-long': 'A booking can last at most 4 hours.',
  taken: 'Someone just booked part of your selection. Pick another time.',
};

export function ResourcePage() {
  const { id = '' } = useParams();
  const resourceQuery = useQuery({ queryKey: queryKeys.resource(id), queryFn: () => resourcesApi.get(id) });
  if (resourceQuery.isError && toApiError(resourceQuery.error).status === 404) {
    return <StatusPage code="404" title={t('Resource not found')} message={t('It may have been removed, or the link is incomplete.')} />;
  }

  return (
    <QueryBoundary
      query={resourceQuery}
      loading={
        <div className="flex flex-col gap-4">
          <Skeleton className="h-7 w-64" />
          <SkeletonSlots />
        </div>
      }
    >
      {(resource) => <ResourceDay key={resource.id} resource={resource} />}
    </QueryBoundary>
  );
}

function ResourceDay({ resource }: { resource: Resource }) {
  const [mode, changeMode] = useTimeMode();
  const user = useCurrentUser();
  const toast = useToast();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const today = todayIn(resource.timezone);
  const lastDay = DateTime.fromISO(today).plus({ days: BOOKING_RULES.maxHorizonDays }).toISODate() ?? today;
  const date = params.get('date') ?? today;

  const availability = useQuery({
    queryKey: queryKeys.availability(resource.id, date),
    queryFn: () => resourcesApi.availability(resource.id, date),
  });
  const mine = useQuery({
    queryKey: ['bookings-on-day', resource.id, date, availability.dataUpdatedAt],
    queryFn: () =>
      bookingsApi.listMine({
        limit: 100,
        from: DateTime.fromISO(date, { zone: resource.timezone }).startOf('day').toUTC().toISO() ?? undefined,
      }),
  });
  useSlotEvents(resource.id);

  const slots = availability.data?.slots;
  const [submitting, setSubmitting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [shake, setShake] = useState(false);
  const onProblem = useCallback(
    (problem: RangeProblem) => toast.show(t(PROBLEM_TEXT[problem]), problem === 'taken' ? 'info' : 'error'),
    [toast],
  );
  const { range, anchor, pick, extend, select, clear } = useSlotSelection(slots, {
    maxSlots: MAX_SLOTS_PER_BOOKING,
    paused: submitting,
    onProblem,
  });

  useEffect(clear, [date, clear]);

  const own = useMemo(
    () =>
      (mine.data?.items ?? [])
        .filter((b) => b.resourceId === resource.id && b.status === 'ACTIVE')
        .map(({ startAt, endAt, title }) => ({ startAt, endAt, title })),
    [mine.data, resource.id],
  );

  const selection = useMemo(() => {
    const first = range && slots?.[range.from];
    const last = range && slots?.[range.to];
    return first && last ? { startAt: first.startAt, endAt: last.endAt } : null;
  }, [slots, range]);

  const [openWhenDone, setOpenWhenDone] = useState(false);
  useEffect(() => {
    if (openWhenDone && anchor === null && selection && !submitting) {
      setSheetOpen(true);
      setOpenWhenDone(false);
    }
  }, [openWhenDone, anchor, selection, submitting]);

  const closeSheet = (open: boolean) => {
    setSheetOpen(open);
    if (!open && !submitting) clear();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[288px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 glass rounded-lg p-4">
          <div className="flex items-center gap-2">
            <ResourceTypeIcon type={resource.type} className="text-accent" />
            <h1 className="text-lg font-semibold">{resource.name}</h1>
          </div>
          <p className="text-fg-muted">{t(RESOURCE_TYPE_LABEL[resource.type])}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" strokeWidth={1.75} aria-hidden /> {resource.capacity}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Clock className="size-4" strokeWidth={1.75} aria-hidden /> {resource.workingHours.start}–{resource.workingHours.end}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe className="size-4" strokeWidth={1.75} aria-hidden /> {zoneName(resource.timezone)}
            </span>
          </div>
          {!resource.isActive && <Badge tone="danger">{t('Inactive: not bookable')}</Badge>}
          <p className="text-xs text-(--fg-subtle)">
            15 min – 4 h · {t('up to')} {BOOKING_RULES.maxHorizonDays} {t('days ahead')}
          </p>
        </div>
        <Calendar value={date} min={today} max={lastDay} today={today} onChange={(iso) => setParams({ date: iso })} />
      </aside>

      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">{DateTime.fromISO(date).toFormat('cccc d LLLL')}</h2>
          <div className="flex items-center gap-3">
            {mode === 'timeline' && <GridLegend />}
            <ModeSwitch mode={mode} onChange={changeMode} />
          </div>
        </div>
        <div className={shake ? 'anim-shake' : undefined} onAnimationEnd={() => setShake(false)}>
          <QueryBoundary
            query={availability}
            loading={<SkeletonSlots />}
            isEmpty={(a) => a.slots.length === 0}
            empty={<EmptyState title={t('Closed on this day')} message={t('Pick another date to see free slots.')} />}
          >
            {(a) => (
              <>
                {mode === 'quick' && (
                  <TimePicker
                    slots={a.slots}
                    timezone={user.timezone}
                    now={now}
                    range={range}
                    maxSlots={MAX_SLOTS_PER_BOOKING}
                    onSelect={select}
                  />
                )}
                {mode === 'timeline' && (
                  <DayGrid
                    slots={a.slots}
                    timezone={user.timezone}
                    now={now}
                    range={range}
                    anchor={anchor}
                    maxSlots={MAX_SLOTS_PER_BOOKING}
                    own={own}
                    onPick={(index, byPointer) => {
                      pick(index);
                      setOpenWhenDone(Boolean(byPointer));
                    }}
                    onBlocked={(index) => {
                      const free = nextFree(a.slots, index, now);
                      toast.show(
                        free >= 0
                          ? `${t('That time is not available.')} ${t('Next free')}: ${formatTime(a.slots[free]?.startAt ?? '', user.timezone)}`
                          : t('That time is not available.'),
                        'info',
                      );
                    }}
                    onExtend={extend}
                    onSelect={(from, to, byPointer) => {
                      select(from, to);
                      setOpenWhenDone(Boolean(byPointer));
                    }}
                    onOpen={() => setSheetOpen(true)}
                    onClear={clear}
                  />
                )}
              </>
            )}
          </QueryBoundary>
        </div>
        {selection && resource.isActive && !sheetOpen && (
          <Button variant="primary" className="sticky bottom-24 z-20 self-start shadow-lg sm:bottom-3" onClick={() => setSheetOpen(true)}>
            Book {formatRange(selection.startAt, selection.endAt, user.timezone)}
          </Button>
        )}
      </section>

      <Sheet
        open={sheetOpen && selection !== null && resource.isActive}
        onOpenChange={closeSheet}
        title={`Book ${resource.name}`}
        description={selection ? formatRange(selection.startAt, selection.endAt, user.timezone) : undefined}
      >
        {selection && (
          <BookingForm
            resource={resource}
            user={user}
            startAt={selection.startAt}
            endAt={selection.endAt}
            onPendingChange={setSubmitting}
            onConflict={() => {
              setShake(true);
              setSheetOpen(false);
            }}
            onBooked={() => {
              setSheetOpen(false);
              clear();
            }}
          />
        )}
      </Sheet>
    </div>
  );
}
