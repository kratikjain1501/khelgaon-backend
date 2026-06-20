import type { UserRoleClaim } from './auth.types';

export interface JwtPayload {
  sub: number;
  username?: string | null;
  name?: string;
  mobileNo?: string;
  authType: 'password' | 'otp';
  roles: UserRoleClaim[];
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
    }
  }
}

export {};
