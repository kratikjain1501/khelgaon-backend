import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Min } from 'class-validator';
import {
  SITE_CONTENT_TYPES,
  type SiteContentType,
} from '../../../common/constants/site-content.constants';

export class ListSiteContentQueryDto {
  @ApiProperty({ enum: SITE_CONTENT_TYPES })
  @IsIn(SITE_CONTENT_TYPES)
  type: SiteContentType;

  @ApiPropertyOptional({ description: 'Filter by sport (achievements or gallery)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  sportsId?: number;
}
