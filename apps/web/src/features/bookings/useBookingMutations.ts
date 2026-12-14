import { type InfiniteData, type QueryKey, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Availability, Booking, BookingPage, CreateBookingBody, Resource, User } from '@task-manager/api-types';
import { bookingsApi } from '../../shared/api/bookings.api';
import { toApiError } from '../../shared/api/errors';
import { queryKeys } from '../../shared/api/query-keys';
import { t } from '../../shared/i18n';
import { formatRange } from '../../shared/lib/time';
import { useToast } from '../../shared/ui/Toast';

export type CachedBooking = Booking & { pending?: true };
type CachedBookingPage = Omit<BookingPage, 'items'> & { items: CachedBooking[] };
type MyBookingsCache = InfiniteData<CachedBookingPage, string | undefined>;

export const isPendingBooking = (booking: CachedBooking): boolean => booking.pending === true;
type Snapshot<T> = Array<[QueryKey, T | undefined]>;

interface CreateVariables {
  body: CreateBookingBody;
  idempotencyKey: string;
}

interface CreateContext {
  availability: Snapshot<Availability>;
  myBookings: Snapshot<MyBookingsCache>;
}

const restore = <T>(queryClient: ReturnType<typeof useQueryClient>, snapshot: Snapshot<T>) =>
  snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));

function markSlotsTaken(data: Availability | undefined, startAt: string, endAt: string): Availability | undefined {
  if (!data) return data;
  const start = new Date(startAt).getTime();
  const end = new Date(endAt).getTime();
  return {
    ...data,
    slots: data.slots.map((s) =>
      new Date(s.startAt).getTime() >= start && new Date(s.startAt).getTime() < end ? { ...s, available: false } : s,
    ),
  };
}

function addToFirstPage(data: MyBookingsCache | undefined, booking: CachedBooking): MyBookingsCache | undefined {
  const [first, ...rest] = data?.pages ?? [];
  if (!data || !first) return data;
  const items = [...first.items, booking].sort((a, b) => a.startAt.localeCompare(b.startAt));
  return { ...data, pages: [{ ...first, items }, ...rest] };
}

function patchBooking(data: MyBookingsCache | undefined, id: string, patch: Partial<Booking>): MyBookingsCache | undefined {
  if (!data) return data;
  return { ...data, pages: data.pages.map((page) => ({ ...page, items: page.items.map((b) => (b.id === id ? { ...b, ...patch } : b)) })) };
}

export const SLOT_TAKEN_MESSAGE = 'Слот щойно зайняли';

export function useCreateBooking(resource: Resource, user: User) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation<Booking, unknown, CreateVariables, CreateContext>({
    mutationFn: ({ body, idempotencyKey }) => bookingsApi.create(body, idempotencyKey),
    onMutate: async ({ body }) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.availabilityOf(resource.id) });
      await queryClient.cancelQueries({ queryKey: queryKeys.myBookingsAll });

      const availability = queryClient.getQueriesData<Availability>({ queryKey: queryKeys.availabilityOf(resource.id) });
      const myBookings = queryClient.getQueriesData<MyBookingsCache>({ queryKey: queryKeys.myBookingsAll });

      availability.forEach(([key]) => queryClient.setQueryData<Availability>(key, (old) => markSlotsTaken(old, body.startAt, body.endAt)));
      const optimistic: CachedBooking = {
        id: `pending-${crypto.randomUUID()}`,
        pending: true,
        resourceId: resource.id,
        resourceName: resource.name,
        userId: user.id,
        userEmail: user.email,
        startAt: body.startAt,
        endAt: body.endAt,
        status: 'ACTIVE',
        title: body.title,
        createdAt: new Date().toISOString(),
      };
      myBookings.forEach(([key]) => queryClient.setQueryData<MyBookingsCache>(key, (old) => addToFirstPage(old, optimistic)));
      return { availability, myBookings };
    },
    onError: (error, _vars, context) => {
      if (context) {
        restore(queryClient, context.availability);
        restore(queryClient, context.myBookings);
      }
      const apiError = toApiError(error);
      if (apiError.code === 'BOOKING_OVERLAP') toast.show(SLOT_TAKEN_MESSAGE, 'error');
    },
    onSuccess: (created) =>
      toast.show(`Booked ${created.resourceName} · ${formatRange(created.startAt, created.endAt, user.timezone)}`, 'success'),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.availabilityOf(resource.id) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBookingsAll });
    },
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation<Booking, unknown, Booking, { myBookings: Snapshot<MyBookingsCache> }>({
    mutationFn: (booking) => bookingsApi.cancel(booking.id),
    onMutate: async (booking) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.myBookingsAll });
      const myBookings = queryClient.getQueriesData<MyBookingsCache>({ queryKey: queryKeys.myBookingsAll });
      myBookings.forEach(([key]) =>
        queryClient.setQueryData<MyBookingsCache>(key, (old) => patchBooking(old, booking.id, { status: 'CANCELLED' })),
      );
      return { myBookings };
    },
    onError: (error, _booking, context) => {
      if (context) restore(queryClient, context.myBookings);
      toast.show(toApiError(error).message, 'error');
    },
    onSuccess: () => toast.show(t('Booking cancelled'), 'success'),
    onSettled: (_data, _error, booking) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.myBookingsAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.availabilityOf(booking.resourceId) });
    },
  });
}
