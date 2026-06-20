import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { CreateEnrollmentDto } from './create-enrollment.dto';

export class UpdateEnrollmentDto extends IntersectionType(
  PartialType(CreateEnrollmentDto),
  AuditUpdateFieldsDto,
) {}
