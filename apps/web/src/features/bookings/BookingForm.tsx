import { zodResolver } from '@hookform/resolvers/zod';
import type { Resource, User } from '@task-manager/api-types';
import { clockToMinutes } from '@task-manager/shared';
import { useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { toApiError } from '../../shared/api/errors';
import { t } from '../../shared/i18n';
import { applyServerErrors } from '../../shared/lib/apply-server-errors';
import { officeTimeHint } from '../../shared/lib/time';
import { Button } from '../../shared/ui/Button';
import { Field, inputClass } from '../../shared/ui/Field';
import { useToast } from '../../shared/ui/Toast';
import { type CreateBookingValues, createBookingSchema } from './booking.schema';
import { useCreateBooking } from './useBookingMutations';

interface Props {
  resource: Resource;
  user: User;
  startAt: string;
  endAt: string;
  onBooked: () => void;
  onConflict?: () => void;
  onPendingChange: (pending: boolean) => void;
}

export function BookingForm({ resource, user, startAt, endAt, onBooked, onConflict, onPendingChange }: Props) {
  const schema = useMemo(
    () =>
      createBookingSchema({
        timezone: resource.timezone,
        startMinute: clockToMinutes(resource.workingHours.start),
        endMinute: clockToMinutes(resource.workingHours.end),
      }),
    [resource],
  );
  const form = useForm<CreateBookingValues>({ resolver: zodResolver(schema), defaultValues: { title: '', startAt, endAt } });
  const mutation = useCreateBooking(resource, user);
  const attemptKey = useRef(crypto.randomUUID());

  useEffect(() => {
    onPendingChange(mutation.isPending);
  }, [mutation.isPending, onPendingChange]);

  useEffect(() => {
    form.setValue('startAt', startAt, { shouldValidate: form.formState.isSubmitted });
    form.setValue('endAt', endAt, { shouldValidate: form.formState.isSubmitted });
  }, [startAt, endAt, form]);

  const onSubmit = form.handleSubmit((values) => {
    if (mutation.isPending) return;
    mutation.mutate(
      { body: { resourceId: resource.id, ...values }, idempotencyKey: attemptKey.current },
      {
        onSuccess: () => {
          attemptKey.current = crypto.randomUUID();
          form.reset({ title: '', startAt, endAt });
          onBooked();
        },
        onError: (error) => {
          const apiError = toApiError(error);
          // A network failure may have reached the server: keep the key so a retry cannot double-book.
          if (!apiError.isNetworkError) attemptKey.current = crypto.randomUUID();
          if (apiError.code === 'BOOKING_OVERLAP') onConflict?.();
          if (!applyServerErrors(apiError, form.setError) || apiError.code === 'BOOKING_OVERLAP') toast.show(apiError.message, 'error');
        },
      },
    );
  });

  const toast = useToast();
  const hint = officeTimeHint(startAt, endAt, user.timezone, resource.timezone);
  const errors = form.formState.errors;
  const rangeError = errors.startAt?.message ?? errors.endAt?.message;
  useEffect(() => {
    if (rangeError) toast.show(rangeError, 'error');
  }, [rangeError, toast]);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {hint && <p className="text-xs text-(--fg-subtle)">{hint}</p>}
      <Field label={t('Title')} error={errors.title?.message}>
        <input type="text" className={inputClass} {...form.register('title')} />
      </Field>
      <Button type="submit" variant="primary" disabled={mutation.isPending}>
        {mutation.isPending ? t('Booking…') : t('Confirm booking')}
      </Button>
    </form>
  );
}
