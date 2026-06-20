import { IntersectionType, PartialType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { CreateRoleDto } from './create-role.dto';

export class UpdateRoleDto extends IntersectionType(
  PartialType(CreateRoleDto),
  AuditUpdateFieldsDto,
) {}
