import type {
  AllBookingsQuery,
  Booking,
  BookingPage,
  CreateBookingBody,
  MyBookingsQuery,
  UpdateBookingBody,
  UtilizationRow,
} from '@task-manager/api-types';
import { http } from './http';

export const bookingsApi = {
  create: async (body: CreateBookingBody, idempotencyKey: string) =>
    (await http.post<Booking>('/bookings', body, { headers: { 'Idempotency-Key': idempotencyKey } })).data,
  reschedule: async (id: string, body: UpdateBookingBody) => (await http.patch<Booking>(`/bookings/${id}`, body)).data,
  cancel: async (id: string) => (await http.post<Booking>(`/bookings/${id}/cancel`)).data,
  listMine: async (params: MyBookingsQuery) => (await http.get<BookingPage>('/bookings/me', { params })).data,
  listAll: async (params: AllBookingsQuery) => (await http.get<BookingPage>('/bookings', { params })).data,
  utilization: async (from: string, to: string) =>
    (await http.get<UtilizationRow[]>('/reports/utilization', { params: { from, to } })).data,
};
