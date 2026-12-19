import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class CheckEnrollmentEligibilityDto {
  @ApiProperty({ example: '897610770215' })
  @TrimString()
  @IsString()
  @Matches(/^\d{12}$/, { message: 'aadharNo must be a 12-digit number' })
  aadharNo: string;

  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @Type(() => Number)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  sportsId: number;

  @ApiPropertyOptional({
    description:
      'Verified enrollment OTP token — required to receive renewal enrollment id hints',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  verificationToken?: string;
}
