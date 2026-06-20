import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class RejectBookingDto {
  @ApiPropertyOptional({ example: 'Slot unavailable due to maintenance' })
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(0, 250)
  remarks?: string;
}
