import { Prisma } from '@prisma/client';
import { AppException } from './app.exception';

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';
const PG_CHECK_VIOLATION = '23514';
const PG_EXCLUSION_VIOLATION = '23P01';

const OVERLAP_CONSTRAINT = 'bookings_no_overlap';

function extractSqlState(error: Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientUnknownRequestError): string | null {
  const metaCode = error instanceof Prisma.PrismaClientKnownRequestError ? error.meta?.code : undefined;
  if (typeof metaCode === 'string') return metaCode;
  const match = /\b(23505|23503|23514|23P01)\b/.exec(error.message);
  return match?.[1] ?? null;
}

function isOverlap(error: Error): boolean {
  return error.message.includes(OVERLAP_CONSTRAINT);
}

/** Translates database constraint violations into API errors; returns null for anything else. */
export function mapDatabaseError(error: unknown): AppException | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError || error instanceof Prisma.PrismaClientUnknownRequestError) {
    const sqlState = extractSqlState(error);

    if (sqlState === PG_EXCLUSION_VIOLATION || isOverlap(error)) {
      return AppException.conflict('BOOKING_OVERLAP', 'The resource is already booked for this time range');
    }
    if (sqlState === PG_UNIQUE_VIOLATION || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) {
      return AppException.conflict('CONFLICT', 'The resource already exists');
    }
    if (sqlState === PG_FOREIGN_KEY_VIOLATION || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003')) {
      return AppException.conflict('CONFLICT', 'The operation violates a reference to another resource');
    }
    if (sqlState === PG_CHECK_VIOLATION) {
      return AppException.conflict('CONFLICT', 'The operation violates a data integrity rule');
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return AppException.notFound('Record not found');
    }
  }
  return null;
}
