import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import {
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
} from '../../../common/constants/validation.constants';

export class CreateEnrollmentDto extends AuditCreateFieldsDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  userId: number;

  @ApiProperty({ example: '9876543210' })
  @IsString()
  @IsNotEmpty()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo: string;

  @ApiProperty({ example: '2026-05-30' })
  @IsDateString()
  registrationDate: string;

  @ApiProperty({ example: '2026-06-01' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2026-12-31' })
  @IsDateString()
  endDate: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  sportsId: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  periodId: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  slotId: number;
}
