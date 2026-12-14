import { isValidTimezone } from '@task-manager/shared';
import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid e-mail'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  email: z.string().trim().email('Enter a valid e-mail'),
  password: z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters'),
  timezone: z.string().refine(isValidTimezone, 'Enter a valid IANA time zone, e.g. Europe/Kyiv'),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
