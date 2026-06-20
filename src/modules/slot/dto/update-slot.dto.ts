import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { CreateSlotDto } from './create-slot.dto';

export class UpdateSlotDto extends IntersectionType(
  PartialType(CreateSlotDto),
  AuditUpdateFieldsDto,
) {}
