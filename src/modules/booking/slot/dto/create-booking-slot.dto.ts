import { AuditCreateFieldsDto } from '../../../../common/dto/audit-fields.dto';
import { VALIDATION } from '../../../../common/constants/validation.constants';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateBookingSlotDto extends AuditCreateFieldsDto {
  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  sportsId: number;

  @ApiProperty({
    example: '6:00-7:00',
    minLength: VALIDATION.SLOT_DESCRIPTION.MIN,
    maxLength: VALIDATION.SLOT_DESCRIPTION.MAX,
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.SLOT_DESCRIPTION.MIN, VALIDATION.SLOT_DESCRIPTION.MAX)
  description: string;

  @ApiProperty({ example: '06:00' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'startTime must be in HH:mm or HH:mm:ss format',
  })
  startTime: string;

  @ApiProperty({ example: '07:00' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, {
    message: 'endTime must be in HH:mm or HH:mm:ss format',
  })
  endTime: string;

  @ApiPropertyOptional({
    example: 1,
    nullable: true,
    minimum: VALIDATION.POSITIVE_ID.MIN,
  })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  categoryId?: number | null;
}
