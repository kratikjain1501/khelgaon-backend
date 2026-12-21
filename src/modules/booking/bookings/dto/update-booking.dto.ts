import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';
import { AuditUpdateFieldsDto } from '../../../../common/dto/audit-fields.dto';
import {
  MOBILE_NO_MESSAGE,
  MOBILE_NO_PATTERN,
} from '../../../../common/constants/validation.constants';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';

export class UpdateBookingDto extends AuditUpdateFieldsDto {
  @ApiPropertyOptional({ example: '8302207268' })
  @IsOptional()
  @TrimString()
  @IsString()
  @Matches(MOBILE_NO_PATTERN, { message: MOBILE_NO_MESSAGE })
  mobileNo?: string;

  @ApiPropertyOptional({ example: '2026-06-20' })
  @IsOptional()
  @IsDateString()
  bookingDate?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  status?: number;

  @ApiPropertyOptional({ example: '2026-06-25' })
  @IsOptional()
  @IsDateString()
  rescheduledDate?: string;

  @ApiPropertyOptional({ example: 2 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rescheduledSlotId?: number;
}
