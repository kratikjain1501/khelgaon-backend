import { PartialType, IntersectionType } from '@nestjs/swagger';
import { AuditUpdateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { CreatePaymentTransactionDto } from './create-payment-transaction.dto';

export class UpdatePaymentTransactionDto extends IntersectionType(
  PartialType(CreatePaymentTransactionDto),
  AuditUpdateFieldsDto,
) {}
