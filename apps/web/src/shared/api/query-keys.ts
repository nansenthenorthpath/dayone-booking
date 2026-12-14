export const queryKeys = {
  resources: (filters: { type?: string; search?: string; includeInactive?: boolean }) => ['resources', filters] as const,
  resource: (id: string) => ['resource', id] as const,
  availability: (id: string, date: string) => ['availability', id, date] as const,
  availabilityOf: (id: string) => ['availability', id] as const,
  myBookings: (filters: { tab: 'upcoming' | 'past' | 'cancelled' }) => ['my-bookings', filters] as const,
  myBookingsAll: ['my-bookings'] as const,
  adminBookings: (filters: Record<string, string | undefined>) => ['admin-bookings', filters] as const,
  utilization: (from: string, to: string) => ['utilization', from, to] as const,
};
