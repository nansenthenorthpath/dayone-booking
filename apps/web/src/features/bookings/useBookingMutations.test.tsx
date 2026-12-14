import { type InfiniteData, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import type { Availability, Booking, BookingPage, Resource, User } from '@task-manager/api-types';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { type ReactNode } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { queryKeys } from '../../shared/api/query-keys';
import { ToastProvider } from '../../shared/ui/Toast';
import { SLOT_TAKEN_MESSAGE, useCancelBooking, useCreateBooking } from './useBookingMutations';

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const resource: Resource = {
  id: 'res-1',
  name: 'Room A',
  type: 'ROOM',
  capacity: 4,
  isActive: true,
  timezone: 'UTC',
  workingHours: { start: '08:00', end: '20:00' },
};
const user: User = { id: 'u1', email: 'u@example.com', role: 'USER', timezone: 'UTC' };

const slot = (hour: number, available = true) => ({
  startAt: `2030-01-10T${String(hour).padStart(2, '0')}:00:00.000Z`,
  endAt: `2030-01-10T${String(hour).padStart(2, '0')}:15:00.000Z`,
  available,
});
const availability = (): Availability => ({
  resourceId: resource.id,
  date: '2030-01-10',
  timezone: 'UTC',
  workingHours: resource.workingHours,
  slots: [slot(9), slot(10), slot(11)],
});

const existing: Booking = {
  id: 'b1',
  resourceId: resource.id,
  resourceName: 'Room A',
  userId: user.id,
  userEmail: user.email,
  startAt: '2030-01-11T09:00:00.000Z',
  endAt: '2030-01-11T10:00:00.000Z',
  status: 'ACTIVE',
  title: 'Existing',
  createdAt: '2030-01-01T00:00:00.000Z',
};
const myBookings = (): InfiniteData<BookingPage, string | undefined> => ({
  pages: [{ items: [existing], nextCursor: null }],
  pageParams: [undefined],
});

function setup() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
  const availabilityKey = queryKeys.availability(resource.id, '2030-01-10');
  const myKey = queryKeys.myBookings({ includePast: false });
  queryClient.setQueryData(availabilityKey, availability());
  queryClient.setQueryData(myKey, myBookings());
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>{children}</ToastProvider>
    </QueryClientProvider>
  );
  return { queryClient, availabilityKey, myKey, wrapper };
}

const body = { resourceId: resource.id, startAt: slot(10).startAt, endAt: slot(11).startAt, title: 'Standup' };
const availableFlags = (data: Availability | undefined) => data?.slots.map((s) => s.available);

describe('optimistic booking creation', () => {
  it('marks the slots taken and lists the booking immediately, before the server answers', async () => {
    server.use(
      http.post('*/bookings', async () => {
        await delay(150);
        return HttpResponse.json({ ...existing, id: 'real', title: 'Standup' }, { status: 201 });
      }),
    );
    const { queryClient, availabilityKey, myKey, wrapper } = setup();
    const { result } = renderHook(() => useCreateBooking(resource, user), { wrapper });

    act(() => result.current.mutate({ body, idempotencyKey: 'key-1' }));

    await waitFor(() => expect(availableFlags(queryClient.getQueryData(availabilityKey))).toEqual([true, false, true]));
    expect(queryClient.getQueryData<InfiniteData<BookingPage>>(myKey)!.pages[0]?.items.map((b) => b.title)).toEqual([
      'Standup',
      'Existing',
    ]);
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });

  it('rolls everything back on 409, tells the user the slot was taken and refreshes the grid', async () => {
    let availabilityFetches = 0;
    server.use(
      http.post('*/bookings', async () => {
        await delay(50);
        return HttpResponse.json({ code: 'BOOKING_OVERLAP', message: 'taken' }, { status: 409 });
      }),
      http.get('*/resources/res-1/availability', () => {
        availabilityFetches++;
        return HttpResponse.json({ ...availability(), slots: [slot(9, false), slot(10), slot(11)] });
      }),
      http.get('*/bookings/me', () => HttpResponse.json({ items: [existing], nextCursor: null })),
    );
    const { queryClient, availabilityKey, myKey, wrapper } = setup();
    const { result } = renderHook(
      () => {
        // the slot grid on screen is an active observer of the availability query
        useQuery({
          queryKey: availabilityKey,
          queryFn: async () => (await fetch('http://localhost/api/resources/res-1/availability')).json(),
          staleTime: Infinity,
        });
        return useCreateBooking(resource, user);
      },
      { wrapper },
    );

    act(() => result.current.mutate({ body, idempotencyKey: 'key-2' }));

    await waitFor(() => expect(result.current.isError).toBe(true));
    // the optimistic marking is gone and the grid was re-fetched from the server (which now reports slot 09:00 as taken)
    await waitFor(() => expect(availableFlags(queryClient.getQueryData(availabilityKey))).toEqual([false, true, true]));
    expect(availabilityFetches).toBe(1);

    expect(queryClient.getQueryData<InfiniteData<BookingPage>>(myKey)!.pages[0]?.items.map((b) => b.title)).toEqual(['Existing']);
    expect(await screen.findByText(SLOT_TAKEN_MESSAGE)).toBeInTheDocument();
  });

  it('sends the same Idempotency-Key header it was given', async () => {
    let received: string | null = null;
    server.use(
      http.post('*/bookings', ({ request }) => {
        received = request.headers.get('idempotency-key');
        return HttpResponse.json(existing, { status: 201 });
      }),
    );
    const { wrapper } = setup();
    const { result } = renderHook(() => useCreateBooking(resource, user), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ body, idempotencyKey: 'attempt-42' });
    });
    expect(received).toBe('attempt-42');
  });
});

describe('optimistic cancellation', () => {
  it('shows CANCELLED immediately and restores ACTIVE when the server rejects', async () => {
    server.use(
      http.post('*/bookings/b1/cancel', async () => {
        await delay(50);
        return HttpResponse.json({ code: 'BOOKING_CANCEL_TOO_LATE', message: 'Too late to cancel' }, { status: 422 });
      }),
    );
    const { queryClient, myKey, wrapper } = setup();
    const { result } = renderHook(() => useCancelBooking(), { wrapper });
    const statusOf = () => queryClient.getQueryData<InfiniteData<BookingPage>>(myKey)!.pages[0]?.items[0]?.status;

    act(() => result.current.mutate(existing));
    await waitFor(() => expect(statusOf()).toBe('CANCELLED'));
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(statusOf()).toBe('ACTIVE');
    expect(await screen.findByText('Too late to cancel')).toBeInTheDocument();
  });
});
