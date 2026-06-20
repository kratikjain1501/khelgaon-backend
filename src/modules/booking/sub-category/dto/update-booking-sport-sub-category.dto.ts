import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../../common/dto/audit-fields.dto';
import { CreateBookingSportSubCategoryDto } from './create-booking-sport-sub-category.dto';

export class UpdateBookingSportSubCategoryDto extends IntersectionType(
  PartialType(CreateBookingSportSubCategoryDto),
  AuditUpdateFieldsDto,
) {}
