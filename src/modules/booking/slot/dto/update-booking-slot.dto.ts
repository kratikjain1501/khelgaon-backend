import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../../common/dto/audit-fields.dto';
import { CreateBookingSlotDto } from './create-booking-slot.dto';

export class UpdateBookingSlotDto extends IntersectionType(
  PartialType(CreateBookingSlotDto),
  AuditUpdateFieldsDto,
) {}
