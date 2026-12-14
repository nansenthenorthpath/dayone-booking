import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHttpClient } from './http-client';

const BASE = 'http://api.test';
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('http client 401 handling', () => {
  let token: string | null;
  let refreshCalls: number;
  const onAuthFailure = vi.fn();

  const makeClient = (refresh: () => Promise<string>) =>
    createHttpClient({
      baseURL: BASE,
      getToken: () => token,
      refreshToken: async () => {
        refreshCalls++;
        const next = await refresh();
        token = next;
        return next;
      },
      onAuthFailure,
    });

  const protectedEndpoint = () =>
    http.get(`${BASE}/items/:id`, ({ request, params }) =>
      request.headers.get('authorization') === 'Bearer fresh'
        ? HttpResponse.json({ id: params.id })
        : HttpResponse.json({ code: 'UNAUTHORIZED', message: 'expired' }, { status: 401 }),
    );

  beforeEach(() => {
    token = 'stale';
    refreshCalls = 0;
    onAuthFailure.mockReset();
  });

  it('calls refresh exactly once when 5 parallel requests get 401, then retries all of them', async () => {
    server.use(protectedEndpoint());
    const client = makeClient(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
      return 'fresh';
    });

    const responses = await Promise.all([1, 2, 3, 4, 5].map((id) => client.get(`/items/${id}`)));

    expect(refreshCalls).toBe(1);
    expect(responses.map((r) => r.data.id)).toEqual(['1', '2', '3', '4', '5']);
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('does not refresh again for a late request that was sent with the old token', async () => {
    server.use(protectedEndpoint());
    const client = makeClient(async () => 'fresh');

    await client.get('/items/1');
    token = 'fresh';
    const late = createHttpClient({ baseURL: BASE, getToken: () => token, refreshToken: async () => 'unused', onAuthFailure });
    await late.get('/items/2', { headers: { Authorization: 'Bearer stale' } });

    expect(refreshCalls).toBe(1);
  });

  it('signals auth failure and rejects every queued request when the refresh fails', async () => {
    server.use(protectedEndpoint());
    const client = createHttpClient({
      baseURL: BASE,
      getToken: () => token,
      refreshToken: async () => {
        refreshCalls++;
        const res = await fetch(`${BASE}/auth/refresh`, { method: 'POST' });
        throw Object.assign(new Error('refresh failed'), { isAxiosError: true, response: { status: res.status } });
      },
      onAuthFailure,
    });
    server.use(http.post(`${BASE}/auth/refresh`, () => HttpResponse.json({ code: 'REFRESH_TOKEN_INVALID' }, { status: 401 })));

    const results = await Promise.allSettled([1, 2, 3].map((id) => client.get(`/items/${id}`)));

    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(onAuthFailure).toHaveBeenCalled();
  });

  it('never tries to refresh for failures of the auth endpoints themselves', async () => {
    server.use(http.post(`${BASE}/auth/login`, () => HttpResponse.json({ code: 'INVALID_CREDENTIALS' }, { status: 401 })));
    const client = makeClient(async () => 'fresh');

    await expect(client.post('/auth/login', {})).rejects.toMatchObject({ response: { status: 401 } });
    expect(refreshCalls).toBe(0);
  });

  it('passes non-401 errors through untouched', async () => {
    server.use(http.get(`${BASE}/boom`, () => HttpResponse.json({ code: 'CONFLICT' }, { status: 409 })));
    const client = makeClient(async () => 'fresh');
    await expect(client.get('/boom')).rejects.toMatchObject({ response: { status: 409 } });
    expect(refreshCalls).toBe(0);
  });
});
