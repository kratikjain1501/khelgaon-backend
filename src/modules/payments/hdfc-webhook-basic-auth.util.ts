import { timingSafeEqual } from 'crypto';

export function parseBasicAuthHeader(
  authorizationHeader: string | undefined,
): { username: string; password: string } | null {
  if (!authorizationHeader?.trim()) {
    return null;
  }

  const [scheme, encoded] = authorizationHeader.split(' ');

  if (scheme?.toLowerCase() !== 'basic' || !encoded?.trim()) {
    return null;
  }

  try {
    const decoded = Buffer.from(encoded, 'base64').toString('utf8');
    const colonIndex = decoded.indexOf(':');

    if (colonIndex < 0) {
      return null;
    }

    return {
      username: decoded.slice(0, colonIndex),
      password: decoded.slice(colonIndex + 1),
    };
  } catch {
    return null;
  }
}

export function verifyBasicAuthCredentials(input: {
  providedUsername: string;
  providedPassword: string;
  expectedUsername: string;
  expectedPassword: string;
}): boolean {
  const userOk = safeEqual(input.providedUsername, input.expectedUsername);
  const passOk = safeEqual(input.providedPassword, input.expectedPassword);
  return userOk && passOk;
}

function safeEqual(left: string, right: string): boolean {
  const leftBuf = Buffer.from(left);
  const rightBuf = Buffer.from(right);

  if (leftBuf.length !== rightBuf.length) {
    return false;
  }

  try {
    return timingSafeEqual(leftBuf, rightBuf);
  } catch {
    return false;
  }
}