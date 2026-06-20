import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { CreateFeePeriodDto } from './create-fee-period.dto';

export class UpdateFeePeriodDto extends IntersectionType(
  PartialType(CreateFeePeriodDto),
  AuditUpdateFieldsDto,
) {}
