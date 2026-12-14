import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Booking, User } from '@task-manager/api-types';
import { clockToMinutes } from '@task-manager/shared';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { bookingsApi } from '../../shared/api/bookings.api';
import { toApiError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { t } from '../../shared/i18n';
import { applyServerErrors } from '../../shared/lib/apply-server-errors';
import { isoToLocalInput, localInputToIso, zoneName } from '../../shared/lib/time';
import { Button } from '../../shared/ui/Button';
import { Field, inputClass } from '../../shared/ui/Field';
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
  if (resource.isPending) return <Skeleton className="h-20 w-full" />;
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
      toast.show(t('Booking moved'), 'success');
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBookingsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.availabilityOf(booking.resourceId) });
      onDone();
    },
    onError: (error) => {
      const apiError = toApiError(error);
      if (apiError.code === 'BOOKING_OVERLAP') form.setError('start', { message: t('That time is already booked.') });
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
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-4">
        <Field label={`Start (${zoneName(user.timezone)})`} error={errors.start?.message}>
          <input
            className={inputClass}
            type="datetime-local"
            step={900}
            {...form.register('start', { required: t('Choose a start time') })}
          />
        </Field>
        <Field label={t('End')} hint={t('15-minute steps, up to 4 hours')} error={errors.end?.message}>
          <input className={inputClass} type="datetime-local" step={900} {...form.register('end', { required: t('Choose an end time') })} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={mutation.isPending}>
          {mutation.isPending ? t('Saving…') : t('Confirm new time')}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          {t('Keep time')}
        </Button>
      </div>
    </form>
  );
}
