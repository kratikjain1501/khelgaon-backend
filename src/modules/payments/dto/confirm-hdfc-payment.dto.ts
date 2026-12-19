import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class ConfirmHdfcPaymentQueryDto {
  @ApiPropertyOptional({ description: 'Gateway order id from return payload' })
  @IsOptional()
  @TrimString()
  @IsString()
  orderId?: string;

  @ApiPropertyOptional({
    example: '8302207268',
    description:
      'Optional on return URL — server resolves from checkout when omitted',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @Matches(/^\d{10}$/, { message: 'mobileNo must be a 10-digit number' })
  mobileNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  order_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  signature?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  signature_algorithm?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  status_id?: string;
}