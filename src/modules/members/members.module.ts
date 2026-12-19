import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UserDetailModule } from '../user-detail/user-detail.module';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';

@Module({
  imports: [AuthModule, UserDetailModule],
  controllers: [MembersController],
  providers: [MembersService],
  exports: [MembersService],
})
export class MembersModule {}