import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class UpdateFamilyMemberDto {
  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  fatherName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  relationshipLabel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  mobileNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @TrimString()
  @IsString()
  pincode?: string;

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