import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class UpdateSportsDto extends AuditUpdateFieldsDto {
  @ApiPropertyOptional({
    example: 'Cricket',
    minLength: VALIDATION.SPORTS_NAME.MIN,
    maxLength: VALIDATION.SPORTS_NAME.MAX,
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(VALIDATION.SPORTS_NAME.MIN, VALIDATION.SPORTS_NAME.MAX)
  sportsName?: string;

  @ApiPropertyOptional({
    example: 50,
    minimum: VALIDATION.CAPACITY.MIN,
    maximum: VALIDATION.CAPACITY.MAX,
  })
  @IsOptional()
  @IsInt()
  @Min(VALIDATION.CAPACITY.MIN)
  @Max(VALIDATION.CAPACITY.MAX)
  capacity?: number;

  @ApiPropertyOptional({ example: '50.00' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{1,8}(\.\d{1,2})?$|^\d{1,8}$|^0(\.0{1,2})?$/, {
    message:
      'registrationFee must be a valid decimal with up to 2 decimal places',
  })
  registrationFee?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(2048)
  imageUrl?: string | null;
}
