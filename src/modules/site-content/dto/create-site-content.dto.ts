import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  IMAGE_URL_MAX_LENGTH,
  IMAGE_URL_MESSAGE,
  IMAGE_URL_PATTERN,
  SITE_CONTENT_TYPES,
  type SiteContentType,
} from '../../../common/constants/site-content.constants';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { TrimEnds } from '../../../common/decorators/trim-ends.decorator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';
import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';

export class CreateSiteContentDto extends AuditCreateFieldsDto {
  @ApiProperty({ enum: SITE_CONTENT_TYPES })
  @IsIn(SITE_CONTENT_TYPES)
  contentType: SiteContentType;

  @ApiProperty({
    example: 'Gold at State Swimming Championship',
    minLength: VALIDATION.CONTENT_TITLE.MIN,
    maxLength: VALIDATION.CONTENT_TITLE.MAX,
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.CONTENT_TITLE.MIN, VALIDATION.CONTENT_TITLE.MAX)
  title: string;

  @ApiProperty({
    minLength: VALIDATION.CONTENT_DESCRIPTION.MIN,
    maxLength: VALIDATION.CONTENT_DESCRIPTION.MAX,
  })
  @TrimEnds()
  @IsString()
  @IsNotEmpty()
  @Length(
    VALIDATION.CONTENT_DESCRIPTION.MIN,
    VALIDATION.CONTENT_DESCRIPTION.MAX,
  )
  description: string;

  @ApiPropertyOptional({ description: 'Public http(s) link to the image' })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(IMAGE_URL_MAX_LENGTH)
  @Matches(IMAGE_URL_PATTERN, { message: IMAGE_URL_MESSAGE })
  imageUrl?: string;

  @ApiPropertyOptional({
    description: 'Extra images for detail page; cover is imageUrl',
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(24)
  @IsString({ each: true })
  @MaxLength(IMAGE_URL_MAX_LENGTH, { each: true })
  @Matches(IMAGE_URL_PATTERN, { each: true, message: IMAGE_URL_MESSAGE })
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value
          .filter((entry): entry is string => typeof entry === 'string')
          .map((url) => url.trim())
          .filter(Boolean)
      : value,
  )
  additionalImageUrls?: string[];

  @ApiPropertyOptional({ description: 'Sport linked to this item' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sportsId?: number;

  @ApiPropertyOptional({ example: 'Swimming — Freestyle' })
  @ValidateIf((dto) => dto.contentType === 'achievement')
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(120)
  achievementCategory?: string;

  @ApiPropertyOptional({ example: 'State' })
  @ValidateIf((dto) => dto.contentType === 'achievement')
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(80)
  achievementLevel?: string;

  @ApiPropertyOptional({ example: 'Rajasthan State Aquatic Championship' })
  @ValidateIf((dto) => dto.contentType === 'achievement')
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(200)
  tournamentName?: string;
}
