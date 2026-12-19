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

export class CreateFamilyMemberDto {
  @ApiProperty({ example: '223456789012' })
  @TrimString()
  @IsString()
  @Matches(/^\d{12}$/)
  aadharNo: string;

  @ApiProperty({
    example: '9876543210',
    description: 'Usually the member’s contact mobile',
  })
  @TrimString()
  @IsString()
  @Matches(/^\d{10}$/)
  mobileNo: string;

  @ApiProperty({ example: 'Rahul Sharma' })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'Rajesh Sharma' })
  @IsOptional()
  @TrimString()
  @IsString()
  fatherName?: string;

  @ApiPropertyOptional({ example: 'Son' })
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(40)
  relationshipLabel?: string;

  @ApiProperty()
  @TrimString()
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  pincode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  bloodGroup?: string;

  @ApiPropertyOptional({ example: '2010-05-12' })
  @IsOptional()
  @TrimString()
  @IsString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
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