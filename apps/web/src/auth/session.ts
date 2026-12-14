import axios from 'axios';
import { tokenStore } from '../api/token-store';
import type { AuthResponse } from '../api/types';

type Listener = () => void;
const authFailureListeners = new Set<Listener>();

export const onAuthFailure = (listener: Listener): (() => void) => {
  authFailureListeners.add(listener);
  return () => authFailureListeners.delete(listener);
};

export const notifyAuthFailure = (): void => {
  tokenStore.set(null);
  authFailureListeners.forEach((listener) => listener());
};

const bare = axios.create({ baseURL: '/api', withCredentials: true });
let inFlight: Promise<AuthResponse> | null = null;

/**
 * Exchanges the httpOnly refresh cookie for a new access token. Calls are coalesced, so React
 * StrictMode's double effects or parallel 401s never spend the same (rotating) token twice.
 */
export function refreshSession(): Promise<AuthResponse> {
  inFlight ??= bare
    .post<AuthResponse>('/auth/refresh')
    .then((res) => {
      tokenStore.set(res.data.accessToken);
      return res.data;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}
