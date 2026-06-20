import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';
import { EnrollmentActionReasonDto } from './enrollment-action-reason.dto';

export class ExtendEnrollmentEndDateDto extends EnrollmentActionReasonDto {
  @ApiProperty({ example: '2026-12-31' })
  @IsDateString()
  endDate: string;
}
