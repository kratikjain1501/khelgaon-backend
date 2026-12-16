import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class VerifyIdCardQueryDto {
  @ApiProperty({ example: 'Student' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  role: string;
}