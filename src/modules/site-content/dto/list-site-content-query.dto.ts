import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  SITE_CONTENT_TYPES,
  type SiteContentType,
} from '../../../common/constants/site-content.constants';

export class ListSiteContentQueryDto {
  @ApiProperty({ enum: SITE_CONTENT_TYPES })
  @IsIn(SITE_CONTENT_TYPES)
  type: SiteContentType;
}
