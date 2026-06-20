import { Module } from '@nestjs/common';
import { UserDetailService } from './user-detail.service';

@Module({
  providers: [UserDetailService],
  exports: [UserDetailService],
})
export class UserDetailModule {}
