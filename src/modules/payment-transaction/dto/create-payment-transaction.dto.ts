import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class CreatePaymentTransactionDto extends AuditCreateFieldsDto {
  @ApiProperty({ example: '2026-05-30T10:00:00.000Z' })
  @IsDateString()
  transDate: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  userId: number;

  @ApiProperty({ example: 'Success' })
  @IsString()
  @IsNotEmpty()
  status: string;

  @ApiProperty({ example: 'OK' })
  @IsString()
  @IsNotEmpty()
  response: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  sportsId: number;
}
