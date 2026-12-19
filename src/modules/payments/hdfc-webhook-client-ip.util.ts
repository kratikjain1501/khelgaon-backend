import type { Request } from 'express';

export function getClientIp(request: Request): string {
  const forwarded = request.headers['x-forwarded-for'];

  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0]?.trim() ?? '';
  }

  if (Array.isArray(forwarded) && forwarded[0]) {
    return forwarded[0].split(',')[0]?.trim() ?? '';
  }

  return request.socket?.remoteAddress?.trim() ?? '';
}

export function isIpAllowed(
  clientIp: string,
  allowedIps: string[],
  options?: { requireAllowlist?: boolean },
): boolean {
  if (allowedIps.length === 0) {
    return !options?.requireAllowlist;
  }

  const normalized = clientIp.replace(/^::ffff:/, '');

  return allowedIps.some(
    (candidate) => candidate.replace(/^::ffff:/, '') === normalized,
  );
}