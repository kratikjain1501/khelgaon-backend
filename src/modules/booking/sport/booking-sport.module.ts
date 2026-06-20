import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { BookingSportController } from './booking-sport.controller';
import { BookingSportService } from './booking-sport.service';

@Module({
  imports: [AuthModule],
  controllers: [BookingSportController],
  providers: [BookingSportService],
  exports: [BookingSportService],
})
export class BookingSportModule {}
