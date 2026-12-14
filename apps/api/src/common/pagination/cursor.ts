import { AppException } from '../errors/app.exception';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export function encodeCursor(payload: { at: Date; id: string }): string {
  return Buffer.from(JSON.stringify({ t: payload.at.toISOString(), i: payload.id })).toString('base64url');
}

export function decodeCursor(cursor: string): { at: Date; id: string } {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (typeof parsed !== 'object' || parsed === null || !('t' in parsed) || !('i' in parsed)) throw new Error('malformed');
    const at = new Date(String(parsed.t));
    if (typeof parsed.i !== 'string' || !parsed.i || Number.isNaN(at.getTime())) throw new Error('malformed');
    return { at, id: parsed.i };
  } catch {
    throw AppException.badRequest('INVALID_CURSOR', 'The cursor is malformed');
  }
}

/** Builds a page from `limit + 1` fetched rows, deriving the cursor from the last returned row. */
export function toPage<T>(rows: T[], limit: number, keyOf: (row: T) => { at: Date; id: string }): Page<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.at(-1);
  return { items, nextCursor: hasMore && last ? encodeCursor(keyOf(last)) : null };
}
