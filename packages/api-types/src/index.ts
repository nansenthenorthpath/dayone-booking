import type { components, paths } from './schema';

type Schemas = components['schemas'];

export type User = Schemas['UserDto'];
export type AuthResponse = Schemas['AuthResponseDto'];
export type Resource = Schemas['ResourceDto'];
export type Availability = Schemas['AvailabilityDto'];
export type Slot = Schemas['SlotDto'];
export type Booking = Schemas['BookingDto'];
export type BookingPage = Schemas['BookingPageDto'];
export type CreateBookingBody = Schemas['CreateBookingDto'];
export type UpdateBookingBody = Schemas['UpdateBookingDto'];
export type CreateResourceBody = Schemas['CreateResourceDto'];
export type UpdateResourceBody = Schemas['UpdateResourceDto'];
export type UtilizationRow = Schemas['UtilizationRowDto'];
export type LoginBody = Schemas['LoginDto'];
export type RegisterBody = Schemas['RegisterDto'];
export type ResourceListQuery = NonNullable<paths['/api/resources']['get']['parameters']['query']>;
export type MyBookingsQuery = NonNullable<paths['/api/bookings/me']['get']['parameters']['query']>;
export type AllBookingsQuery = NonNullable<paths['/api/bookings']['get']['parameters']['query']>;
export type AuditPage = Schemas['AuditPageDto'];
export type AuditLog = Schemas['AuditLogDto'];
export type SessionInfo = Schemas['SessionDto'];
export type ChangePasswordBody = Schemas['ChangePasswordDto'];
export type UpdateProfileBody = Schemas['UpdateProfileDto'];
