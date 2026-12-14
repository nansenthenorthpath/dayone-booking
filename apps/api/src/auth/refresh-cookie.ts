import { ConfigService } from '@nestjs/config';
import { CookieOptions, Response } from 'express';

export const REFRESH_COOKIE = 'refresh_token';
const COOKIE_PATH = '/api/auth';

function options(config: ConfigService): CookieOptions {
  return {
    httpOnly: true,
    secure: config.getOrThrow<boolean>('COOKIE_SECURE'),
    sameSite: 'strict',
    path: COOKIE_PATH,
  };
}

export function setRefreshCookie(res: Response, config: ConfigService, token: string): void {
  const maxAge = config.getOrThrow<number>('REFRESH_TTL_DAYS') * 24 * 60 * 60 * 1000;
  res.cookie(REFRESH_COOKIE, token, { ...options(config), maxAge });
}

export function clearRefreshCookie(res: Response, config: ConfigService): void {
  res.clearCookie(REFRESH_COOKIE, options(config));
}
