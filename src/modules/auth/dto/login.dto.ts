import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'superAdmin' })
  @IsString()
  @IsNotEmpty()
  username: string;

  @ApiProperty({ example: 'superAdmin123' })
  @IsString()
  @MinLength(6)
  password: string;
}
