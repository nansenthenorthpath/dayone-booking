import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Resource } from '@task-manager/api-types';
import { useState } from 'react';
import { toApiError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { resourcesApi } from '../../shared/api/resources.api';
import { QueryBoundary } from '../../shared/ui/QueryBoundary';
import { useToast } from '../../shared/ui/Toast';
import { ResourceForm } from './ResourceForm';

const FILTERS = { includeInactive: true };

export function AdminResourcesPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [editing, setEditing] = useState<Resource | 'new' | null>(null);
  const query = useQuery({ queryKey: queryKeys.resources(FILTERS), queryFn: () => resourcesApi.list(FILTERS) });

  const toggleActive = useMutation({
    mutationFn: (resource: Resource) => resourcesApi.update(resource.id, { isActive: !resource.isActive }),
    onSuccess: (resource) => {
      toast.show(resource.isActive ? 'Resource activated' : 'Resource deactivated; its future bookings were cancelled', 'success');
      void queryClient.invalidateQueries({ queryKey: ['resources'] });
    },
    onError: (error) => toast.show(toApiError(error).message, 'error'),
  });

  return (
    <section>
      <h1>Manage resources</h1>
      <button onClick={() => setEditing('new')}>New resource</button>
      {editing && (
        <ResourceForm
          key={editing === 'new' ? 'new' : editing.id}
          resource={editing === 'new' ? undefined : editing}
          onDone={() => setEditing(null)}
        />
      )}
      <QueryBoundary query={query} isEmpty={(items) => items.length === 0} emptyMessage="No resources yet.">
        {(items) => (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Capacity</th>
                <th>Hours</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((resource) => (
                <tr key={resource.id}>
                  <td>{resource.name}</td>
                  <td>{resource.type}</td>
                  <td>{resource.capacity}</td>
                  <td>
                    {resource.workingHours.start}–{resource.workingHours.end} ({resource.timezone})
                  </td>
                  <td>{resource.isActive ? 'Active' : 'Inactive'}</td>
                  <td>
                    <button onClick={() => setEditing(resource)}>Edit</button>{' '}
                    <button disabled={toggleActive.isPending} onClick={() => toggleActive.mutate(resource)}>
                      {resource.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </QueryBoundary>
    </section>
  );
}
