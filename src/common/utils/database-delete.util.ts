import { ConflictException } from '@nestjs/common';

function getPostgresErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }

  if ('code' in error && typeof error.code === 'string') {
    return error.code;
  }

  if ('cause' in error) {
    return getPostgresErrorCode(error.cause);
  }

  return undefined;
}

export function throwIfDeleteBlockedByReference(
  error: unknown,
  message: string,
): never {
  if (getPostgresErrorCode(error) === '23503') {
    throw new ConflictException(message);
  }

  throw error;
}
