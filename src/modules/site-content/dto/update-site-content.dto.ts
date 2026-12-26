import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  IMAGE_URL_MAX_LENGTH,
  IMAGE_URL_MESSAGE,
  IMAGE_URL_PATTERN,
} from '../../../common/constants/site-content.constants';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { TrimEnds } from '../../../common/decorators/trim-ends.decorator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';

export class UpdateSiteContentDto extends AuditUpdateFieldsDto {
  @ApiPropertyOptional({
    minLength: VALIDATION.CONTENT_TITLE.MIN,
    maxLength: VALIDATION.CONTENT_TITLE.MAX,
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @Length(VALIDATION.CONTENT_TITLE.MIN, VALIDATION.CONTENT_TITLE.MAX)
  title?: string;

  @ApiPropertyOptional({
    minLength: VALIDATION.CONTENT_DESCRIPTION.MIN,
    maxLength: VALIDATION.CONTENT_DESCRIPTION.MAX,
  })
  @IsOptional()
  @TrimEnds()
  @IsString()
  @Length(
    VALIDATION.CONTENT_DESCRIPTION.MIN,
    VALIDATION.CONTENT_DESCRIPTION.MAX,
  )
  description?: string;

  @ApiPropertyOptional({
    description: 'Public http(s) link to the image. Send null to remove it.',
    nullable: true,
  })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(IMAGE_URL_MAX_LENGTH)
  @Matches(IMAGE_URL_PATTERN, { message: IMAGE_URL_MESSAGE })
  imageUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Replace extra images list. Send [] to clear.',
    type: [String],
    nullable: true,
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(24)
  @IsString({ each: true })
  @MaxLength(IMAGE_URL_MAX_LENGTH, { each: true })
  @Matches(IMAGE_URL_PATTERN, { each: true, message: IMAGE_URL_MESSAGE })
  @Transform(({ value }) =>
    value === null
      ? []
      : Array.isArray(value)
        ? value
            .filter((entry): entry is string => typeof entry === 'string')
            .map((url) => url.trim())
            .filter(Boolean)
        : value,
  )
  additionalImageUrls?: string[] | null;
}
