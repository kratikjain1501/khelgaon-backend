import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OtpModule } from '../otp/otp.module';
import { UserDetailModule } from '../user-detail/user-detail.module';
import { PublicContactController } from './public-contact.controller';
import { PublicUserController } from './public-user.controller';
import { UserController } from './user.controller';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { UserService } from './user.service';

@Module({
  imports: [AuthModule, OtpModule, UserDetailModule],
  controllers: [UserController, PublicUserController, PublicContactController],
  providers: [UserService, SuperAdminGuard],
  exports: [UserService],
})
export class UserModule {}
