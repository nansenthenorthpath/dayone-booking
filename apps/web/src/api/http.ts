import { notifyAuthFailure, refreshSession } from '../auth/session';
import { createHttpClient } from './http-client';
import { tokenStore } from './token-store';

export const http = createHttpClient({
  baseURL: '/api',
  getToken: tokenStore.get,
  refreshToken: async () => (await refreshSession()).accessToken,
  onAuthFailure: notifyAuthFailure,
});
