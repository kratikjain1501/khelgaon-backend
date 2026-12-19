import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PublicProfileModule } from '../public-profile/public-profile.module';
import { IdCardsController } from './id-cards.controller';
import { IdCardsService } from './id-cards.service';
import { PublicIdCardsController } from './public-id-cards.controller';

@Module({
  imports: [AuthModule, PublicProfileModule],
  controllers: [IdCardsController, PublicIdCardsController],
  providers: [IdCardsService],
})
export class IdCardsModule {}