import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class CompleteEnrollmentAfterPaymentDto {
  @ApiProperty({ description: 'HDFC SmartGateway order_id from checkout' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @ApiPropertyOptional({
    description:
      'Checkout token from Pay & Enroll (optional if server has payment_checkout for this order)',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  checkoutToken?: string;
}