import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class ApproveBookingDto {
  @ApiPropertyOptional({ example: 'Approved by admin after verification' })
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(0, 250)
  remarks?: string;
}
