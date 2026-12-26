import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OtpModule } from '../otp/otp.module';
import { UserDetailModule } from '../user-detail/user-detail.module';
import { UserModule } from '../user/user.module';
import { CloudinaryService } from './cloudinary.service';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';

@Module({
  imports: [AuthModule, OtpModule, UserDetailModule, UserModule],
  controllers: [MediaController],
  providers: [CloudinaryService, MediaService],
  exports: [CloudinaryService, MediaService],
})
export class MediaModule {}