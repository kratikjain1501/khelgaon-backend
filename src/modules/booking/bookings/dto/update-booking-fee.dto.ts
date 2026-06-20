import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class UpdateBookingFeeDto {
  @ApiProperty({ example: '500.00' })
  @TrimString()
  @IsString()
  @Matches(/^\d{1,8}(\.\d{1,2})?$/, {
    message: 'totalFee must be a valid amount with up to 2 decimal places',
  })
  totalFee: string;

  @ApiPropertyOptional({ example: 'Discount applied by admin' })
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(0, 250)
  remarks?: string;
}
