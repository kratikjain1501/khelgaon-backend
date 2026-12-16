import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, MinLength } from 'class-validator';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class RejectBookingDto {
  @ApiProperty({ example: 'Slot unavailable due to maintenance' })
  @TrimString()
  @IsString()
  @MinLength(3, { message: 'Please provide a reason for rejection' })
  @Length(3, 250)
  remarks: string;
}
