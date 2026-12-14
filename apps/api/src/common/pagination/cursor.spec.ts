import { decodeCursor, encodeCursor, toPage } from './cursor';

describe('cursor', () => {
  it('round-trips an opaque base64url cursor', () => {
    const at = new Date('2030-01-10T10:00:00.000Z');
    const cursor = encodeCursor({ at, id: 'abc' });
    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCursor(cursor)).toEqual({ at, id: 'abc' });
  });

  it.each(['', '%%%', Buffer.from('{"t":"nope","i":"x"}').toString('base64url'), Buffer.from('{}').toString('base64url')])(
    'rejects malformed cursor %p',
    (cursor) => {
      expect(() => decodeCursor(cursor)).toThrow();
    },
  );

  it('toPage returns a cursor only when more rows exist and trims the probe row', () => {
    const rows = [1, 2, 3].map((n) => ({ id: String(n), at: new Date(2030, 0, n) }));
    const page = toPage(rows, 2, (r) => r);
    expect(page.items).toHaveLength(2);
    expect(decodeCursor(page.nextCursor!).id).toBe('2');
    expect(toPage(rows.slice(0, 2), 2, (r) => r).nextCursor).toBeNull();
  });
});
