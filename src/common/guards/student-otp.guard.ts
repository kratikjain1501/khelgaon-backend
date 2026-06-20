import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

@Injectable()
export class StudentOtpGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{ user?: { authType?: string } }>();
    const user = request.user;

    if (user?.authType !== 'otp') {
      throw new UnauthorizedException('Student OTP login required');
    }

    return true;
  }
}
