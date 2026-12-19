import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Max, Min } from 'class-validator';
import { EnrollmentActionReasonDto } from './enrollment-action-reason.dto';

export class ExtendEnrollmentEndDateDto extends EnrollmentActionReasonDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Extend current end date by this many days (e.g. 10)',
    minimum: 1,
    maximum: 366,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(366)
  extendDays?: number;
}
