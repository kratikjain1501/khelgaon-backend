import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateFeesDto extends AuditCreateFieldsDto {
  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  periodId: number;

  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  sportsId: number;

  @ApiPropertyOptional({ example: 1, nullable: true, minimum: VALIDATION.POSITIVE_ID.MIN })
  @IsOptional()
  @ValidateIf((_object, value) => value !== null)
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  categoryId?: number | null;

  @ApiProperty({ example: '1500.00' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{1,8}(\.\d{1,2})?$|^\d{1,8}$/, {
    message: 'amount must be a valid decimal with up to 2 decimal places',
  })
  amount: string;
}
