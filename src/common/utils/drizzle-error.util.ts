type PgCause = Error & { code?: string; detail?: string };

function getPgCause(error: Error): PgCause | undefined {
  const withCause = error as Error & { cause?: unknown };

  if (withCause.cause instanceof Error) {
    return withCause.cause as PgCause;
  }

  return undefined;
}

export function isDrizzleQueryError(error: unknown): error is Error {
  return error instanceof Error && error.name === 'DrizzleQueryError';
}

/**
 * User-safe message for payment fulfillment / API errors caused by Drizzle/Postgres.
 */
export function resolveDrizzlePublicMessage(
  error: Error,
  isProduction: boolean,
): { status: number; message: string } {
  const cause = getPgCause(error);
  const code = cause?.code;

  if (code === '42703' || code === '42P01') {
    return {
      status: 503,
      message: isProduction
        ? 'The service is temporarily unavailable. Please try again later or contact support.'
        : code === '42P01'
          ? `Database table missing (${cause?.message ?? 'unknown'}). Run: npm run db:migrate:run`
          : `Database schema is missing a column (${cause?.message ?? 'unknown'}). Run: npm run db:migrate:run`,
    };
  }

  if (code === 'ECONNREFUSED' || code === 'ENOTFOUND') {
    return {
      status: 503,
      message: isProduction
        ? 'The service is temporarily unavailable.'
        : `Cannot reach PostgreSQL (${cause?.message ?? code}). Check DATABASE_URL and SSH tunnel (port 5433) if using UAT.`,
    };
  }

  if (code === '23505') {
    return {
      status: 409,
      message:
        'This payment was already processed or conflicts with an existing enrollment. Check My Enrollments or contact support with your order reference.',
    };
  }

  if (code === '23503') {
    return {
      status: 400,
      message:
        'Payment could not be linked to enrollment because related data is missing or invalid. Contact support with your order reference.',
    };
  }

  if (!isProduction && cause?.message) {
    return { status: 500, message: cause.message };
  }

  if (!isProduction) {
    return { status: 500, message: error.message };
  }

  return {
    status: 500,
    message:
      'Payment was received but enrollment could not be saved. Contact support with your order reference if money was debited.',
  };
}