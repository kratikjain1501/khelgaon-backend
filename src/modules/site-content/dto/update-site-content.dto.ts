import { ApiPropertyOptional } from '@nestjs/swagger';
import {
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
}
