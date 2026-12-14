import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { RESOURCE_TYPES } from '@task-manager/shared';
import { useForm } from 'react-hook-form';
import { toApiError } from '../../shared/api/errors';
import { resourcesApi } from '../../shared/api/resources.api';
import { applyServerErrors } from '../../shared/lib/apply-server-errors';
import { RESOURCE_TYPE_LABEL } from '../../shared/lib/labels';
import { Button } from '../../shared/ui/Button';
import { Field, inputClass } from '../../shared/ui/Field';
import { useToast } from '../../shared/ui/Toast';
import { type ResourceFormOutput, type ResourceFormValues, resourceSchema } from './resource.schema';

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
    <form onSubmit={form.handleSubmit((values) => mutation.mutate(values))} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-4">
        <Field label="Name" error={errors.name?.message}>
          <input className={inputClass} {...form.register('name')} />
        </Field>
        <Field label="Type" error={errors.type?.message}>
          <select className={inputClass} {...form.register('type')}>
            {RESOURCE_TYPES.map((t) => (
              <option key={t} value={t}>
                {RESOURCE_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Capacity" error={errors.capacity?.message}>
          <input className={inputClass} type="number" min={1} {...form.register('capacity')} />
        </Field>
        <Field label="Office time zone" hint="IANA name, e.g. Europe/Kyiv" error={errors.timezone?.message}>
          <input className={inputClass} {...form.register('timezone')} />
        </Field>
        <Field label="Opens" hint="HH:mm, office time" error={errors.start?.message}>
          <input className={inputClass} inputMode="numeric" {...form.register('start')} />
        </Field>
        <Field label="Closes" hint="HH:mm, 24:00 for midnight" error={errors.end?.message}>
          <input className={inputClass} inputMode="numeric" {...form.register('end')} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving…' : resource ? 'Save changes' : 'Create resource'}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Close
        </Button>
      </div>
    </form>
  );
}
