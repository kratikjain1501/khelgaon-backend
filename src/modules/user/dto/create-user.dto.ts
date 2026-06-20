import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
} from 'class-validator';

export class CreateUserDto extends AuditCreateFieldsDto {
  @ApiProperty({ example: '123456789012' })
  @IsString()
  @Length(12, 12)
  @Matches(/^\d{12}$/, { message: 'aadharNo must be exactly 12 digits' })
  aadharNo: string;

  @ApiProperty({ example: '9876543210' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{10}$/, { message: 'mobileNo must be a 10-digit number' })
  mobileNo: string;

  @ApiProperty({ example: 'Rahul Sharma' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'Rajesh Sharma' })
  @IsOptional()
  @IsString()
  fatherName?: string;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  roleId: number;

  @ApiPropertyOptional({
    example: 1,
    description: 'Required when role is Coach — assigns coach to this sport',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  sportsId?: number;

  @ApiPropertyOptional({ example: 0, enum: [0, 1] })
  @IsOptional()
  @IsInt()
  @IsIn([0, 1])
  feeConcession?: number;
}
