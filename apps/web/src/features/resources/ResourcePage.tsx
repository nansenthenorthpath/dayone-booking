import { useQuery } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { BOOKING_RULES } from '@task-manager/shared';
import { DateTime } from 'luxon';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { toApiError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { RESOURCE_TYPE_LABEL } from '../../shared/lib/labels';
import { formatRange, todayIn } from '../../shared/lib/time';
import { useNow } from '../../shared/lib/useNow';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { ResourceTypeIcon } from '../../shared/ui/icons';
import { EmptyState, QueryBoundary } from '../../shared/ui/QueryBoundary';
import { Skeleton, SkeletonSlots } from '../../shared/ui/Skeleton';
import { StatusPage } from '../../shared/ui/StatusPage';
import { useToast } from '../../shared/ui/Toast';
import { useCurrentUser } from '../auth';
import { BookingForm, MAX_SLOTS_PER_BOOKING } from '../bookings';
import { SlotGrid, SlotLegend } from './SlotGrid';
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
    return <StatusPage code="404" title="Resource not found" message="It may have been removed, or the link is incomplete." />;
  }

  return (
    <QueryBoundary
      query={resourceQuery}
      loading={
        <div className="stack">
          <Skeleton width={260} height={30} />
          <SkeletonSlots />
        </div>
      }
    >
      {(resource) => <ResourceDay key={resource.id} resource={resource} />}
    </QueryBoundary>
  );
}

const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} h`, rest && `${rest} min`].filter(Boolean).join(' ');
};

function ResourceDay({ resource }: { resource: Resource }) {
  const resourceId = resource.id;
  const user = useCurrentUser();
  const toast = useToast();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const today = todayIn(resource.timezone);
  const lastDay = DateTime.fromISO(today).plus({ days: BOOKING_RULES.maxHorizonDays }).toISODate() ?? today;
  const date = params.get('date') ?? today;

  const availability = useQuery({
    queryKey: queryKeys.availability(resourceId, date),
    queryFn: () => resourcesApi.availability(resourceId, date),
  });
  useSlotEvents(resourceId);

  const slots = availability.data?.slots;
  const [submitting, setSubmitting] = useState(false);
  const onProblem = useCallback(
    (problem: RangeProblem) => toast.show(PROBLEM_TEXT[problem], problem === 'taken' ? 'info' : 'error'),
    [toast],
  );
  const { range, anchor, pick, extend, clear } = useSlotSelection(slots, {
    maxSlots: MAX_SLOTS_PER_BOOKING,
    paused: submitting,
    onProblem,
  });

  useEffect(clear, [date, clear]);

  const selection = useMemo(() => {
    const first = range && slots?.[range.from];
    const last = range && slots?.[range.to];
    return first && last ? { startAt: first.startAt, endAt: last.endAt } : null;
  }, [slots, range]);

  const shiftDay = (days: number) => setParams({ date: DateTime.fromISO(date).plus({ days }).toISODate() ?? date });
  const minutes = selection ? (new Date(selection.endAt).getTime() - new Date(selection.startAt).getTime()) / 60_000 : 0;

  return (
    <>
      <div className="page-header">
        <div className="resource-card-head">
          <ResourceTypeIcon type={resource.type} />
          <div>
            <h1>{resource.name}</h1>
            <p className="muted">
              {RESOURCE_TYPE_LABEL[resource.type]} · up to {resource.capacity} · open{' '}
              <span className="mono">
                {resource.workingHours.start}–{resource.workingHours.end}
              </span>{' '}
              office time ({resource.timezone})
            </p>
          </div>
        </div>
        {!resource.isActive && <Badge tone="danger">Inactive — not bookable</Badge>}
      </div>

      <div className="booking-layout">
        <div className="stack">
          <div className="day-controls">
            <Button variant="secondary" aria-label="Previous day" onClick={() => shiftDay(-1)} disabled={date <= today}>
              ←
            </Button>
            <label className="field">
              <span className="field-label">Date ({resource.timezone})</span>
              <input
                type="date"
                value={date}
                min={today}
                max={lastDay}
                onChange={(e) => e.target.value && setParams({ date: e.target.value })}
              />
            </label>
            <Button variant="secondary" aria-label="Next day" onClick={() => shiftDay(1)} disabled={date >= lastDay}>
              →
            </Button>
            {date !== today && (
              <Button variant="ghost" onClick={() => setParams({})}>
                Today
              </Button>
            )}
          </div>
          <div className="spread">
            <SlotLegend />
            <span className="subtle">Times in your zone · {user.timezone}</span>
          </div>
          {anchor !== null && (
            <p className="selection-summary" aria-live="polite">
              Now pick the end slot — up to 4 hours from the start. Faded slots are out of reach.
            </p>
          )}
          <QueryBoundary
            query={availability}
            loading={<SkeletonSlots />}
            isEmpty={(a) => a.slots.length === 0}
            empty={<EmptyState title="Closed on this day" message="Pick another date to see free slots." />}
          >
            {(a) => (
              <SlotGrid
                slots={a.slots}
                timezone={user.timezone}
                now={now}
                range={range}
                anchor={anchor}
                maxSlots={MAX_SLOTS_PER_BOOKING}
                onPick={pick}
                onExtend={extend}
              />
            )}
          </QueryBoundary>
        </div>

        {selection && resource.isActive ? (
          <aside className="card booking-panel stack" aria-label="Your booking">
            <div className="spread">
              <div>
                <p className="field-label">{formatRange(selection.startAt, selection.endAt, user.timezone)}</p>
                <p className="subtle">{formatDuration(minutes)}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={clear}>
                Clear
              </Button>
            </div>
            <BookingForm
              resource={resource}
              user={user}
              startAt={selection.startAt}
              endAt={selection.endAt}
              onPendingChange={setSubmitting}
              onBooked={clear}
            />
          </aside>
        ) : (
          <aside className="card booking-panel booking-panel-idle stack" aria-label="Your booking">
            <h2>Book a time</h2>
            <p className="muted">
              {resource.isActive
                ? `Choose a start slot, then an end slot. Bookings last 15 minutes to 4 hours and can be made up to ${BOOKING_RULES.maxHorizonDays} days ahead.`
                : 'This resource is inactive, so it cannot be booked.'}
            </p>
            <p className="subtle">
              Your bookings live in <Link to="/bookings">My bookings</Link>.
            </p>
          </aside>
        )}
      </div>
    </>
  );
}
