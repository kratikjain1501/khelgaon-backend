import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class CancelMyBookingDto {
  @ApiPropertyOptional({ maxLength: 250 })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(250)
  reason?: string;
}