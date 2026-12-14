import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { RESOURCE_TYPES } from '@task-manager/shared';
import { useForm } from 'react-hook-form';
import { toApiError } from '../../api/errors';
import { resourcesApi } from '../../api/resources.api';
import { FormField } from '../../components/FormField';
import { useToast } from '../../components/Toast';
import { applyServerErrors } from '../../lib/apply-server-errors';
import { type ResourceFormOutput, type ResourceFormValues, resourceSchema } from '../../validation/resource.schema';

interface Props {
  resource?: Resource;
  onDone: () => void;
}

const toDefaults = (resource?: Resource): ResourceFormValues =>
  resource
    ? {
        name: resource.name,
        type: resource.type,
        capacity: resource.capacity,
        timezone: resource.timezone,
        start: resource.workingHours.start,
        end: resource.workingHours.end,
      }
    : { name: '', type: 'ROOM', capacity: 1, timezone: 'Europe/Kyiv', start: '08:00', end: '20:00' };

export function ResourceForm({ resource, onDone }: Props) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const form = useForm<ResourceFormValues, unknown, ResourceFormOutput>({
    resolver: zodResolver(resourceSchema),
    defaultValues: toDefaults(resource),
  });

  const mutation = useMutation({
    mutationFn: (values: ResourceFormOutput) => {
      const body = {
        name: values.name,
        type: values.type,
        capacity: values.capacity,
        timezone: values.timezone,
        workingHours: { start: values.start, end: values.end },
      };
      return resource ? resourcesApi.update(resource.id, body) : resourcesApi.create(body);
    },
    onSuccess: () => {
      toast.show(resource ? 'Resource updated' : 'Resource created', 'success');
      void queryClient.invalidateQueries({ queryKey: ['resources'] });
      void queryClient.invalidateQueries({ queryKey: ['resource'] });
      onDone();
    },
    onError: (error) => {
      const apiError = toApiError(error);
      if (!applyServerErrors(apiError, form.setError, { 'workingHours.start': 'start', 'workingHours.end': 'end' }))
        toast.show(apiError.message, 'error');
    },
  });

  const { errors } = form.formState;
  return (
    <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate className="card inline-form">
      <FormField label="Name" error={errors.name?.message}>
        <input {...form.register('name')} />
      </FormField>
      <FormField label="Type" error={errors.type?.message}>
        <select {...form.register('type')}>
          {RESOURCE_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </FormField>
      <FormField label="Capacity" error={errors.capacity?.message}>
        <input type="number" min={1} {...form.register('capacity')} />
      </FormField>
      <FormField label="Office time zone" error={errors.timezone?.message}>
        <input {...form.register('timezone')} />
      </FormField>
      <FormField label="Opens (HH:mm)" error={errors.start?.message}>
        <input {...form.register('start')} />
      </FormField>
      <FormField label="Closes (HH:mm)" error={errors.end?.message}>
        <input {...form.register('end')} />
      </FormField>
      <button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? 'Saving…' : 'Save'}
      </button>
      <button type="button" onClick={onDone}>
        Cancel
      </button>
    </form>
  );
}
