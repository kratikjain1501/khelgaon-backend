import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateSlotDto extends AuditCreateFieldsDto {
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

  @ApiPropertyOptional({ example: 1, nullable: true, minimum: VALIDATION.POSITIVE_ID.MIN })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  categoryId?: number | null;
}
