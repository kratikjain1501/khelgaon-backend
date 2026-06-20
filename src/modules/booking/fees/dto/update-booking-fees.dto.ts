import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../../common/dto/audit-fields.dto';
import { CreateBookingFeesDto } from './create-booking-fees.dto';

export class UpdateBookingFeesDto extends IntersectionType(
  PartialType(CreateBookingFeesDto),
  AuditUpdateFieldsDto,
) {}
