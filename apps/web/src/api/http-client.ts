import axios, { type AxiosError, type AxiosInstance } from 'axios';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retried?: boolean;
  }
}

export interface HttpClientOptions {
  baseURL: string;
  getToken: () => string | null;
  /** Obtains a fresh access token (e.g. via the refresh cookie). Called at most once per burst of 401s. */
  refreshToken: () => Promise<string>;
  onAuthFailure: () => void;
}

const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

const bearer = (token: string) => `Bearer ${token}`;

export function createHttpClient(options: HttpClientOptions): AxiosInstance {
  const client = axios.create({ baseURL: options.baseURL, withCredentials: true });
  let refreshing: Promise<string> | null = null;

  const refreshOnce = (): Promise<string> => {
    refreshing ??= options.refreshToken().finally(() => {
      refreshing = null;
    });
    return refreshing;
  };

  client.interceptors.request.use((config) => {
    const token = options.getToken();
    if (token && !config.headers.Authorization) config.headers.Authorization = bearer(token);
    return config;
  });

  client.interceptors.response.use(undefined, async (error: AxiosError) => {
    const config = error.config;
    const isAuthCall = AUTH_PATHS.some((path) => config?.url?.startsWith(path));
    if (error.response?.status !== 401 || !config || config._retried || isAuthCall) throw error;

    config._retried = true;
    const sentWith = config.headers.Authorization;
    const current = options.getToken();

    try {
      // Another request may already have refreshed the token while this one was in flight.
      const token = current && bearer(current) !== sentWith ? current : await refreshOnce();
      config.headers.Authorization = bearer(token);
      return await client.request(config);
    } catch (retryError) {
      if (axios.isAxiosError(retryError) && retryError.response?.status === 401) options.onAuthFailure();
      throw retryError;
    }
  });

  return client;
}
