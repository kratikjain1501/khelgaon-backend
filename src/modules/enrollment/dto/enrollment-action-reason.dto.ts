import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class EnrollmentActionReasonDto {
  @ApiProperty({
    example: 'Student requested extension due to travel.',
    minLength: 5,
    maxLength: 500,
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'Reason must be at least 5 characters' })
  @MaxLength(500)
  reason: string;
}
