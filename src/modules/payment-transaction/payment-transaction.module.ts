import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { SportsModule } from '../sports/sports.module';
import { UserModule } from '../user/user.module';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard';
import { PaymentTransactionController } from './payment-transaction.controller';
import { PaymentTransactionService } from './payment-transaction.service';

@Module({
  imports: [AuthModule, UserModule, SportsModule],
  controllers: [PaymentTransactionController],
  providers: [PaymentTransactionService, SuperAdminGuard],
})
export class PaymentTransactionModule {}
