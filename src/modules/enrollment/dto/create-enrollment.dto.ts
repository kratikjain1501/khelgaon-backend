import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class CreateEnrollmentDto extends AuditCreateFieldsDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  userId: number;

  @ApiProperty({ example: '9876543210' })
  @IsString()
  @IsNotEmpty()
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
