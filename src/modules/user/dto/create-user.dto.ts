import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import {
  AADHAR_NO_MESSAGE,
  AADHAR_NO_PATTERN,
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
  VALIDATION,
} from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class CreateUserDto extends AuditCreateFieldsDto {
  @ApiProperty({ example: '123456789012' })
  @TrimString()
  @IsString()
  @Matches(AADHAR_NO_PATTERN, { message: AADHAR_NO_MESSAGE })
  aadharNo: string;

  @ApiProperty({ example: '9876543210' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo: string;

  @ApiProperty({ example: 'Rahul Sharma' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.STUDENT_NAME.MIN, VALIDATION.STUDENT_NAME.MAX)
  name: string;

  @ApiPropertyOptional({ example: 'Rajesh Sharma' })
  @IsOptional()
  @IsString()
  fatherName?: string;

  @ApiPropertyOptional({
    example: 'Captain',
    description: 'Optional designation shown on ID card when set',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(80)
  post?: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  roleId: number;

  @ApiPropertyOptional({
    example: 1,
    description: 'Required when role is Coach — assigns coach to this sport',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  sportsId?: number;

  @ApiPropertyOptional({ example: 0, enum: [0, 1] })
  @IsOptional()
  @IsInt()
  @IsIn([0, 1])
  feeConcession?: number;

  @ApiPropertyOptional({
    description: 'Coach profile photo URL from POST /media/upload',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(2048)
  @IsUrl({ require_protocol: true })
  photoUrl?: string;
}
