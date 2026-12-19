import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class CompleteEnrollmentAfterPaymentDto {
  @ApiProperty({ description: 'HDFC SmartGateway order_id from checkout' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @ApiProperty({
    description: 'Checkout token issued when enrollment payment was started',
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  checkoutToken: string;
}