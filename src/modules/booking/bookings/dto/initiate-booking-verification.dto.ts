import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import {
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
} from '../../../../common/constants/validation.constants';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class InitiateBookingVerificationDto {
  @ApiProperty({ example: '8302207268' })
  @TrimString()
  @IsString()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo: string;
}
