import { AuditCreateFieldsDto } from '../../../../common/dto/audit-fields.dto';
import { VALIDATION } from '../../../../common/constants/validation.constants';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class CreateBookingSportDto extends AuditCreateFieldsDto {
  @ApiProperty({
    example: 'Cricket Ground',
    minLength: VALIDATION.SPORTS_NAME.MIN,
    maxLength: VALIDATION.SPORTS_NAME.MAX,
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.SPORTS_NAME.MIN, VALIDATION.SPORTS_NAME.MAX)
  sportsName: string;
}
