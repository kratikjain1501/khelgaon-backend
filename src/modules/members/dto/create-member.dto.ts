import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
} from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class CreateMemberDto {
  @ApiProperty({ example: '123456789012' })
  @TrimString()
  @IsString()
  @Matches(/^\d{12}$/)
  aadharNo: string;

  @ApiProperty({ example: '9876543210' })
  @TrimString()
  @IsString()
  @Matches(/^\d{10}$/)
  mobileNo: string;

  @ApiProperty({ example: 'Rajesh Sharma' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'Late Shri Sharma' })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(120)
  fatherName?: string;

  @ApiProperty({ example: 'Full postal address' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  pincode?: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @TrimString()
  @IsString()
  emergencyNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsUrl({ require_protocol: true })
  photoUrl?: string;
}