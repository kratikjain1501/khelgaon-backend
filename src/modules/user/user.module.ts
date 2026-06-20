import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PublicUserController } from './public-user.controller';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [AuthModule],
  controllers: [UserController, PublicUserController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
