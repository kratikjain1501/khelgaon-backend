import type { CookieOptions, Response } from 'express';

export const SESSION_COOKIE_NAME = 'khelgaon_session';

export function buildSessionCookieOptions(options: {
  secure: boolean;
  maxAgeMs: number;
}): CookieOptions {
  return {
    httpOnly: true,
    secure: options.secure,
    sameSite: 'lax',
    path: '/api',
    maxAge: options.maxAgeMs,
  };
}

export function setSessionCookie(
  res: Response,
  accessToken: string,
  options: { secure: boolean; maxAgeMs: number },
): void {
  res.cookie(
    SESSION_COOKIE_NAME,
    accessToken,
    buildSessionCookieOptions(options),
  );
}

export function clearSessionCookie(res: Response, secure: boolean): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api',
  });
}