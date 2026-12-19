import type { Request } from 'express';
import { SESSION_COOKIE_NAME } from '../auth/session-cookie';

export function extractAccessToken(request: Request): string | null {
  const cookieToken = request.cookies?.[SESSION_COOKIE_NAME];

  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  const authorization = request.headers.authorization;

  if (authorization?.startsWith('Bearer ')) {
    const bearer = authorization.slice(7).trim();
    return bearer.length > 0 ? bearer : null;
  }

  return null;
}