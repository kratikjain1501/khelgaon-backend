import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class InitiateEnrollmentVerificationDto {
  @ApiProperty({ example: '8302207268' })
  @TrimString()
  @IsString()
  @Matches(/^\d{10}$/, { message: 'mobileNo must be a 10-digit number' })
  mobileNo: string;
}
