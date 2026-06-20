import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { CreateSportsSubCategoryDto } from './create-sports-sub-category.dto';

export class UpdateSportsSubCategoryDto extends IntersectionType(
  PartialType(CreateSportsSubCategoryDto),
  AuditUpdateFieldsDto,
) {}
