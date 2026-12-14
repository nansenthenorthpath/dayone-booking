import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { useState } from 'react';
import { toApiError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { RESOURCE_TYPE_LABEL } from '../../shared/lib/labels';
import { Badge } from '../../shared/ui/Badge';
import { Button } from '../../shared/ui/Button';
import { ConfirmDialog } from '../../shared/ui/Dialog';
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
      <div className="page-header">
        <div>
          <h1>Manage resources</h1>
          <p className="muted">Working hours are set in each resource&apos;s office time zone.</p>
        </div>
        <Button variant="primary" onClick={() => setEditing('new')}>
          New resource
        </Button>
      </div>

      {editing && (
        <ResourceForm
          key={editing === 'new' ? 'new' : editing.id}
          resource={editing === 'new' ? undefined : editing}
          onDone={() => setEditing(null)}
        />
      )}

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
                <th>Status</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((resource) => (
                <tr key={resource.id}>
                  <td>{resource.name}</td>
                  <td>{RESOURCE_TYPE_LABEL[resource.type]}</td>
                  <td className="num">{resource.capacity}</td>
                  <td>
                    <span className="mono">
                      {resource.workingHours.start}–{resource.workingHours.end}
                    </span>{' '}
                    <span className="subtle">{resource.timezone}</span>
                  </td>
                  <td>{resource.isActive ? <Badge tone="success">Active</Badge> : <Badge tone="danger">Inactive</Badge>}</td>
                  <td>
                    <div className="row">
                      <Button size="sm" variant="secondary" onClick={() => setEditing(resource)}>
                        Edit
                      </Button>
                      {resource.isActive ? (
                        <Button size="sm" variant="danger-quiet" onClick={() => setDeactivating(resource)}>
                          Deactivate
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={setActive.isPending}
                          onClick={() => setActive.mutate({ resource, isActive: true })}
                        >
                          Activate
                        </Button>
                      )}
                    </div>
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
