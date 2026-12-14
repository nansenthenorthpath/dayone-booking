import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Booking, User } from '@task-manager/api-types';
import { clockToMinutes } from '@task-manager/shared';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { bookingsApi } from '../../shared/api/bookings.api';
import { toApiError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { applyServerErrors } from '../../shared/lib/apply-server-errors';
import { isoToLocalInput, localInputToIso } from '../../shared/lib/time';
import { Button } from '../../shared/ui/Button';
import { Field } from '../../shared/ui/Field';
import { ErrorState } from '../../shared/ui/QueryBoundary';
import { Skeleton } from '../../shared/ui/Skeleton';
import { useToast } from '../../shared/ui/Toast';
import { rescheduleSchema } from './booking.schema';

interface Props {
  booking: Booking;
  user: User;
  onDone: () => void;
}

interface FormValues {
  start: string;
  end: string;
}

export function RescheduleForm({ booking, user, onDone }: Props) {
  const resource = useQuery({ queryKey: queryKeys.resource(booking.resourceId), queryFn: () => resourcesApi.get(booking.resourceId) });
  if (resource.isPending) return <Skeleton height={80} />;
  if (resource.isError) return <ErrorState error={resource.error} onRetry={() => void resource.refetch()} />;
  return <Inner booking={booking} user={user} onDone={onDone} hours={resource.data.workingHours} timezone={resource.data.timezone} />;
}

function Inner({ booking, user, onDone, hours, timezone }: Props & { hours: { start: string; end: string }; timezone: string }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const schema = useMemo(
    () => rescheduleSchema({ timezone, startMinute: clockToMinutes(hours.start), endMinute: clockToMinutes(hours.end) }),
    [hours, timezone],
  );
  const form = useForm<FormValues>({
    defaultValues: { start: isoToLocalInput(booking.startAt, user.timezone), end: isoToLocalInput(booking.endAt, user.timezone) },
  });

  const mutation = useMutation({
    mutationFn: (body: { startAt: string; endAt: string }) => bookingsApi.reschedule(booking.id, body),
    onSuccess: () => {
      toast.show('Booking moved', 'success');
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBookingsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.availabilityOf(booking.resourceId) });
      onDone();
    },
    onError: (error) => {
      const apiError = toApiError(error);
      if (apiError.code === 'BOOKING_OVERLAP') form.setError('start', { message: 'That time is already booked.' });
      else if (!applyServerErrors(apiError, form.setError)) toast.show(apiError.message, 'error');
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    const candidate = { startAt: localInputToIso(values.start, user.timezone), endAt: localInputToIso(values.end, user.timezone) };
    const parsed = schema.safeParse(candidate);
    if (!parsed.success) {
      parsed.error.issues.forEach((issue) => form.setError(issue.path[0] === 'endAt' ? 'end' : 'start', { message: issue.message }));
      return;
    }
    mutation.mutate(candidate);
  });

  const { errors } = form.formState;
  return (
    <form onSubmit={onSubmit} noValidate className="stack" style={{ marginTop: 'var(--space-4)' }}>
      <div className="form-grid">
        <Field label={`Start (${user.timezone})`} error={errors.start?.message}>
          <input type="datetime-local" step={900} {...form.register('start', { required: 'Choose a start time' })} />
        </Field>
        <Field label="End" hint="15-minute steps, up to 4 hours" error={errors.end?.message}>
          <input type="datetime-local" step={900} {...form.register('end', { required: 'Choose an end time' })} />
        </Field>
      </div>
      <div className="form-actions">
        <Button type="submit" variant="primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : 'Move booking'}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Keep current time
        </Button>
      </div>
    </form>
  );
}
