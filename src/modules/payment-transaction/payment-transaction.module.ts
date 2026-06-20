import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SportsModule } from '../sports/sports.module';
import { UserModule } from '../user/user.module';
import { PaymentTransactionController } from './payment-transaction.controller';
import { PaymentTransactionService } from './payment-transaction.service';

@Module({
  imports: [AuthModule, UserModule, SportsModule],
  controllers: [PaymentTransactionController],
  providers: [PaymentTransactionService],
})
export class PaymentTransactionModule {}
