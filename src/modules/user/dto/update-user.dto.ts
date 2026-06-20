import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends IntersectionType(
  PartialType(CreateUserDto),
  AuditUpdateFieldsDto,
) {}
