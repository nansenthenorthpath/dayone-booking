import { useQuery } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { queryKeys } from '../../api/query-keys';
import { resourcesApi } from '../../api/resources.api';
import { useCurrentUser } from '../../auth/AuthContext';
import { QueryBoundary } from '../../components/QueryBoundary';
import { useToast } from '../../components/Toast';
import { useSlotEvents } from '../../hooks/useSlotEvents';
import { todayIn } from '../../lib/time';
import { MAX_SLOTS_PER_BOOKING } from '../../validation/booking.schema';
import { BookingForm } from './BookingForm';
import { SlotGrid, type SlotRange } from './SlotGrid';

export function ResourcePage() {
  const { id = '' } = useParams();
  const resourceQuery = useQuery({ queryKey: queryKeys.resource(id), queryFn: () => resourcesApi.get(id) });

  return <QueryBoundary query={resourceQuery}>{(resource) => <ResourceDay key={resource.id} resource={resource} />}</QueryBoundary>;
}

function ResourceDay({ resource }: { resource: Resource }) {
  const resourceId = resource.id;
  const user = useCurrentUser();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') ?? todayIn(resource.timezone);

  const availability = useQuery({
    queryKey: queryKeys.availability(resourceId, date),
    queryFn: () => resourcesApi.availability(resourceId, date),
  });
  useSlotEvents(resourceId);

  const [anchor, setAnchor] = useState<number | null>(null);
  const [range, setRange] = useState<SlotRange | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const slots = availability.data?.slots;

  useEffect(() => {
    setAnchor(null);
    setRange(null);
  }, [date]);

  useEffect(() => {
    if (!slots || !range || submitting) return;
    if (slots.slice(range.from, range.to + 1).some((s) => !s.available)) {
      setRange(null);
      setAnchor(null);
      toast.show('Your selection is no longer available.', 'info');
    }
  }, [slots, range, submitting, toast]);

  const pick = useCallback(
    (index: number) => {
      if (!slots) return;
      if (anchor === null) {
        setAnchor(index);
        setRange({ from: index, to: index });
        return;
      }
      const from = Math.min(anchor, index);
      const to = Math.max(anchor, index);
      const blocked = slots.slice(from, to + 1).some((s) => !s.available);
      if (blocked || to - from + 1 > MAX_SLOTS_PER_BOOKING) {
        toast.show(blocked ? 'The range contains unavailable slots.' : 'A booking can last at most 4 hours.', 'error');
        setAnchor(null);
        setRange(null);
        return;
      }
      setRange({ from, to });
      setAnchor(null);
    },
    [slots, anchor, toast],
  );

  const selection = useMemo(() => {
    const first = range && slots?.[range.from];
    const last = range && slots?.[range.to];
    return first && last ? { startAt: first.startAt, endAt: last.endAt } : null;
  }, [slots, range]);

  return (
    <section>
      <h1>{resource.name}</h1>
      <p className="muted">
        {resource.type} · {resource.workingHours.start}–{resource.workingHours.end} office time ({resource.timezone})
        {!resource.isActive && ' · deactivated'}
      </p>
      <label className="field inline">
        <span>Date ({resource.timezone})</span>
        <input type="date" value={date} onChange={(e) => e.target.value && setParams({ date: e.target.value })} />
      </label>
      <p className="muted">Times are shown in your time zone ({user.timezone}). Click a start slot, then an end slot.</p>

      <QueryBoundary query={availability} isEmpty={(a) => a.slots.length === 0} emptyMessage="The resource is closed on this day.">
        {(a) => <SlotGrid slots={a.slots} timezone={user.timezone} range={range} onPick={pick} />}
      </QueryBoundary>

      {selection && resource.isActive && (
        <BookingForm
          resource={resource}
          user={user}
          startAt={selection.startAt}
          endAt={selection.endAt}
          onPendingChange={setSubmitting}
          onBooked={() => {
            setRange(null);
            setAnchor(null);
          }}
        />
      )}
    </section>
  );
}
