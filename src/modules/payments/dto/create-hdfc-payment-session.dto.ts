import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class CreateHdfcPaymentSessionDto {
  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(1)
  transactionId: number;

  @ApiProperty({ example: '8302207268' })
  @TrimString()
  @IsString()
  @Matches(/^\d{10}$/, { message: 'mobileNo must be a 10-digit number' })
  mobileNo: string;

  @ApiProperty({ example: 'Rahul Sharma' })
  @TrimString()
  @IsString()
  customerName: string;

  @ApiProperty({ enum: ['enrollment', 'booking'] })
  @IsIn(['enrollment', 'booking'])
  context: 'enrollment' | 'booking';

  @ApiPropertyOptional({ example: 'Enrollment fee payment' })
  @IsOptional()
  @TrimString()
  @IsString()
  description?: string;
}