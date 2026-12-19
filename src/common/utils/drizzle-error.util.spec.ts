import {
  isDrizzleQueryError,
  resolveDrizzlePublicMessage,
} from './drizzle-error.util';

describe('drizzle-error.util', () => {
  it('detects DrizzleQueryError by name', () => {
    const error = new Error('Failed query');
    error.name = 'DrizzleQueryError';
    expect(isDrizzleQueryError(error)).toBe(true);
  });

  it('maps missing column to schema guidance in dev', () => {
    const error = new Error('Failed query');
    error.name = 'DrizzleQueryError';
    const pg = new Error(
      'column "renewal_anchor_payment_date" of relation "enrollment" does not exist',
    );
    (pg as Error & { code: string }).code = '42703';
    (error as Error & { cause: Error }).cause = pg;

    const result = resolveDrizzlePublicMessage(error, false);
    expect(result.status).toBe(503);
    expect(result.message).toContain('db:migrate:run');
  });
});