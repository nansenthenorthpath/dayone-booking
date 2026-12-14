import { isAxiosError } from 'axios';
import { z } from 'zod';

const fieldIssueSchema = z.object({ field: z.string(), messages: z.array(z.string()) });
const errorBodySchema = z.object({ code: z.string(), message: z.string(), details: z.array(fieldIssueSchema).optional() });

export type FieldIssue = z.infer<typeof fieldIssueSchema>;

export class ApiError extends Error {
  constructor(
    readonly status: number | null,
    readonly code: string,
    message: string,
    readonly details: FieldIssue[] = [],
  ) {
    super(message);
  }

  get isNetworkError(): boolean {
    return this.status === null;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (isAxiosError(error)) {
    if (!error.response) return new ApiError(null, 'NETWORK_ERROR', 'Cannot reach the server');
    const body = errorBodySchema.safeParse(error.response.data);
    return body.success
      ? new ApiError(error.response.status, body.data.code, body.data.message, body.data.details)
      : new ApiError(error.response.status, 'UNKNOWN', error.message);
  }
  return new ApiError(null, 'UNKNOWN', error instanceof Error ? error.message : 'Unexpected error');
}
