import bcrypt from 'bcrypt';

export const DEFAULT_UAT_TEST_LOGIN_PASSWORD = 'Testing@123';

export function isUatTestLoginEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const nodeEnv = env.NODE_ENV ?? 'development';
  if (nodeEnv === 'production') {
    return false;
  }
  return env.UAT_TEST_LOGIN_ENABLED === 'true';
}

export function getUatTestLoginPassword(
  env: NodeJS.ProcessEnv = process.env,
): string {
  return env.UAT_TEST_LOGIN_PASSWORD?.trim() || DEFAULT_UAT_TEST_LOGIN_PASSWORD;
}

export async function hashUatTestLoginPassword(
  env: NodeJS.ProcessEnv = process.env,
): Promise<string> {
  return bcrypt.hash(getUatTestLoginPassword(env), 10);
}

export async function matchesUatTestLoginPassword(
  plain: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<boolean> {
  if (!isUatTestLoginEnabled(env)) {
    return false;
  }
  return plain === getUatTestLoginPassword(env);
}