import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { map, type Observable } from 'rxjs';
import type { Response } from 'express';
import {
  clearSessionCookie,
  setSessionCookie,
} from '../auth/session-cookie';

type AuthLikeResponse = {
  accessToken?: string;
  logout?: true;
};

@Injectable()
export class SessionCookieInterceptor implements NestInterceptor {
  constructor(private readonly configService: ConfigService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const res = context.switchToHttp().getResponse<Response>();
    const secure =
      this.configService.get<string>('nodeEnv') === 'production' ||
      this.configService.get<boolean>('auth.cookieSecure') === true;
    const maxAgeMs = this.parseJwtMaxAgeMs();

    return next.handle().pipe(
      map((data: unknown) => {
        if (!data || typeof data !== 'object') {
          return data;
        }

        const payload = data as AuthLikeResponse;

        if (payload.logout === true) {
          clearSessionCookie(res, secure);
          return data;
        }

        if (typeof payload.accessToken === 'string' && payload.accessToken) {
          setSessionCookie(res, payload.accessToken, { secure, maxAgeMs });

          if (this.configService.get<boolean>('auth.stripAccessTokenFromBody')) {
            const { accessToken: _removed, ...rest } = data as Record<
              string,
              unknown
            >;
            return rest;
          }
        }

        return data;
      }),
    );
  }

  private parseJwtMaxAgeMs(): number {
    const raw = this.configService.get<string>('jwt.expiresIn', '24h');
    const match = /^(\d+)([smhd])$/.exec(raw.trim());

    if (!match) {
      return 24 * 60 * 60 * 1000;
    }

    const value = Number(match[1]);
    const unit = match[2];

    switch (unit) {
      case 's':
        return value * 1000;
      case 'm':
        return value * 60 * 1000;
      case 'h':
        return value * 60 * 60 * 1000;
      case 'd':
        return value * 24 * 60 * 60 * 1000;
      default:
        return 24 * 60 * 60 * 1000;
    }
  }
}