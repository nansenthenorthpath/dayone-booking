import type { AuthResponse } from '@task-manager/api-types';
import axios from 'axios';
import { tokenStore } from '../api/token-store';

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

// Coalesced: a rotating refresh token must never be spent twice by StrictMode effects or parallel 401s.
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
