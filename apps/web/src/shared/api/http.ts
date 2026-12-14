import { createHttpClient } from './http-client';
import { notifyAuthFailure, refreshSession } from './session';
import { tokenStore } from './token-store';

export const http = createHttpClient({
  baseURL: '/api',
  getToken: tokenStore.get,
  refreshToken: async () => (await refreshSession()).accessToken,
  onAuthFailure: notifyAuthFailure,
});
