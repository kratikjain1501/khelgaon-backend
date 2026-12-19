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
  MaxLength,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class CreateSportsDto extends AuditCreateFieldsDto {
  @ApiProperty({
    example: 'Cricket',
    minLength: VALIDATION.SPORTS_NAME.MIN,
    maxLength: VALIDATION.SPORTS_NAME.MAX,
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.SPORTS_NAME.MIN, VALIDATION.SPORTS_NAME.MAX)
  sportsName: string;

  @ApiProperty({
    example: 50,
    minimum: VALIDATION.CAPACITY.MIN,
    maximum: VALIDATION.CAPACITY.MAX,
  })
  @IsInt()
  @Min(VALIDATION.CAPACITY.MIN)
  @Max(VALIDATION.CAPACITY.MAX)
  capacity: number;

  @ApiProperty({ example: '50.00' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{1,8}(\.\d{1,2})?$|^\d{1,8}$|^0(\.0{1,2})?$/, {
    message:
      'registrationFee must be a valid decimal with up to 2 decimal places',
  })
  registrationFee: string;

  @ApiPropertyOptional({
    description: 'Public image URL (e.g. Google Drive direct link)',
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(2048)
  imageUrl?: string;
}
