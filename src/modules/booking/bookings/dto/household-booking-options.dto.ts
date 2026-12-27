import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class HouseholdBookingOptionsDto {
  @ApiProperty({
    description: 'OTP verification token from the booking mobile step',
  })
  @TrimString()
  @IsString()
  @MinLength(20)
  verificationToken: string;
}