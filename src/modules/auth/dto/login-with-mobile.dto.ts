import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import {
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
} from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class LoginWithMobileDto {
  @ApiProperty({ example: '9876543210' })
  @TrimString()
  @IsString()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo: string;

  @ApiProperty({ description: 'UAT-only test password (disabled in production)' })
  @TrimString()
  @IsString()
  password: string;
}