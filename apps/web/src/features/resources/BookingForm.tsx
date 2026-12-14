import { zodResolver } from '@hookform/resolvers/zod';
import type { Resource, User } from '@task-manager/api-types';
import { clockToMinutes } from '@task-manager/shared';
import { useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { toApiError } from '../../api/errors';
import { FormField } from '../../components/FormField';
import { useCreateBooking } from '../../hooks/useBookingMutations';
import { applyServerErrors } from '../../lib/apply-server-errors';
import { formatRange, officeTimeHint } from '../../lib/time';
import { type CreateBookingValues, createBookingSchema } from '../../validation/booking.schema';

interface Props {
  resource: Resource;
  user: User;
  startAt: string;
  endAt: string;
  onBooked: () => void;
  onPendingChange: (pending: boolean) => void;
}

export function BookingForm({ resource, user, startAt, endAt, onBooked, onPendingChange }: Props) {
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
          applyServerErrors(apiError, form.setError);
        },
      },
    );
  });

  const hint = officeTimeHint(startAt, endAt, user.timezone, resource.timezone);
  const errors = form.formState.errors;
  const serverMessage = mutation.error ? toApiError(mutation.error) : null;

  return (
    <form onSubmit={onSubmit} noValidate className="card">
      <h3>Book {resource.name}</h3>
      <p>{formatRange(startAt, endAt, user.timezone)}</p>
      {hint && <p className="muted">{hint}</p>}
      <FormField label="Title" error={errors.title?.message}>
        <input type="text" {...form.register('title')} />
      </FormField>
      {(errors.startAt || errors.endAt) && (
        <p role="alert" className="field-error">
          {errors.startAt?.message ?? errors.endAt?.message}
        </p>
      )}
      {serverMessage && serverMessage.details.length === 0 && (
        <p role="alert" className="field-error">
          {serverMessage.message}
        </p>
      )}
      <button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? 'Booking…' : 'Book'}
      </button>
    </form>
  );
}
