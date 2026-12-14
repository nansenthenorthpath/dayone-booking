let accessToken: string | null = null;

/** The access token lives in memory only; it is never written to localStorage. */
export const tokenStore = {
  get: (): string | null => accessToken,
  set: (token: string | null): void => {
    accessToken = token;
  },
};
