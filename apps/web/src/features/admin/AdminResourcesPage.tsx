import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { toApiError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { RESOURCE_TYPE_LABEL } from '../../shared/lib/labels';
import { zoneName } from '../../shared/lib/time';
import { Button } from '../../shared/ui/Button';
import { ResourceTypeIcon } from '../../shared/ui/icons';
import { ConfirmDialog, Sheet, Switch } from '../../shared/ui/overlay';
import { EmptyState, QueryBoundary } from '../../shared/ui/QueryBoundary';
import { Table } from '../../shared/ui/Table';
import { useToast } from '../../shared/ui/Toast';
import { ResourceForm } from './ResourceForm';

const FILTERS = { includeInactive: true };

export function AdminResourcesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Resource | 'new' | null>(null);
  const [deactivating, setDeactivating] = useState<Resource | null>(null);
  const query = useQuery({ queryKey: queryKeys.resources(FILTERS), queryFn: () => resourcesApi.list(FILTERS) });

  const setActive = useMutation({
    mutationFn: ({ resource, isActive }: { resource: Resource; isActive: boolean }) => resourcesApi.update(resource.id, { isActive }),
    onSuccess: (resource) => {
      toast.show(
        resource.isActive ? `${resource.name} is bookable again` : `${resource.name} deactivated; its future bookings were cancelled`,
        'success',
      );
      setDeactivating(null);
      void queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
    onError: (error) => toast.show(toApiError(error).message, 'error'),
  });

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Resources</h1>
          <p className="text-fg-muted">Working hours are set in each resource&apos;s office time zone.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing('new')}>
          <Plus aria-hidden /> New resource
        </Button>
      </div>

      <Sheet
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editing === 'new' ? 'New resource' : `Edit ${editing?.name ?? ''}`}
      >
        {editing && (
          <ResourceForm
            key={editing === 'new' ? 'new' : editing.id}
            resource={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>

      <QueryBoundary
        query={query}
        isEmpty={(items) => items.length === 0}
        empty={<EmptyState title="No resources yet" message="Create the first room, desk or piece of equipment." />}
      >
        {(items) => (
          <Table label="Resources">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th className="num">Capacity</th>
                <th>Office hours</th>
                <th>Active</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((resource) => (
                <tr key={resource.id}>
                  <td>{resource.name}</td>
                  <td>
                    <span className="inline-flex items-center gap-2">
                      <ResourceTypeIcon type={resource.type} className="text-fg-muted" /> {RESOURCE_TYPE_LABEL[resource.type]}
                    </span>
                  </td>
                  <td className="num">{resource.capacity}</td>
                  <td>
                    <span className="font-mono text-xs">
                      {resource.workingHours.start}–{resource.workingHours.end}
                    </span>{' '}
                    <span className="text-xs text-(--fg-subtle)">{zoneName(resource.timezone)}</span>
                  </td>
                  <td>
                    <Switch
                      checked={resource.isActive}
                      disabled={setActive.isPending}
                      aria-label={`${resource.name} active`}
                      onCheckedChange={(checked) => (checked ? setActive.mutate({ resource, isActive: true }) : setDeactivating(resource))}
                    />
                  </td>
                  <td className="text-right">
                    <Button variant="icon" aria-label={`Edit ${resource.name}`} onClick={() => setEditing(resource)}>
                      <Pencil aria-hidden />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </QueryBoundary>

      <ConfirmDialog
        open={deactivating !== null}
        title={`Deactivate ${deactivating?.name ?? ''}?`}
        confirmLabel="Deactivate and cancel bookings"
        busy={setActive.isPending}
        onConfirm={() => deactivating && setActive.mutate({ resource: deactivating, isActive: false })}
        onCancel={() => setDeactivating(null)}
      >
        Nobody will be able to book it, and every upcoming booking for it is cancelled. You can activate it again later, but the cancelled
        bookings stay cancelled.
      </ConfirmDialog>
    </>
  );
}
