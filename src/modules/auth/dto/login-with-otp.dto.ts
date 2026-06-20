import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class LoginWithOtpDto {
  @ApiProperty()
  @TrimString()
  @IsString()
  @IsNotEmpty()
  verificationToken: string;
}
