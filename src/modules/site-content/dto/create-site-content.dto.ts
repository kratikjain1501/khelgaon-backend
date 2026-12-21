import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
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
}
