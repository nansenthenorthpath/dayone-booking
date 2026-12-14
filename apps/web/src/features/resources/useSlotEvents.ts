import { fetchEventSource } from '@microsoft/fetch-event-source';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { queryKeys } from '../../shared/api/query-keys';
import { refreshSession } from '../../shared/api/session';
import { tokenStore } from '../../shared/api/token-store';

class FatalStreamError extends Error {}

export function useSlotEvents(resourceId: string | undefined): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!resourceId) return;
    const abort = new AbortController();

    void fetchEventSource(`/api/resources/${resourceId}/events`, {
      signal: abort.signal,
      openWhenHidden: true,
      fetch: (input, init) =>
        window.fetch(input, { ...init, headers: { ...init?.headers, Authorization: `Bearer ${tokenStore.get() ?? ''}` } }),
      async onopen(response) {
        if (response.ok) return;
        if (response.status === 401) {
          await refreshSession().catch(() => undefined);
          throw new Error('token expired');
        }
        throw new FatalStreamError(`Event stream rejected: ${response.status}`);
      },
      onmessage(event) {
        if (event.event === 'slots.changed') void queryClient.invalidateQueries({ queryKey: queryKeys.availabilityOf(resourceId) });
      },
      onerror(error) {
        if (error instanceof FatalStreamError) throw error;
      },
    }).catch(() => undefined);

    return () => abort.abort();
  }, [resourceId, queryClient]);
}
