import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, Matches } from 'class-validator';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class ApproveBookingDto {
  @ApiPropertyOptional({ example: 'Approved by admin after verification' })
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(0, 250)
  remarks?: string;

  @ApiPropertyOptional({
    example: '1500.00',
    description: 'Final payable amount after admin review (optional override)',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/, {
    message: 'totalFee must be a valid amount',
  })
  totalFee?: string;
}
