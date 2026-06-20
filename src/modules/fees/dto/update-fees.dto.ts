import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { CreateFeesDto } from './create-fees.dto';

export class UpdateFeesDto extends IntersectionType(
  PartialType(CreateFeesDto),
  AuditUpdateFieldsDto,
) {}
