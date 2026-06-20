import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';
import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class CreateRoleDto extends AuditCreateFieldsDto {
  @ApiProperty({ example: 'Coach', minLength: VALIDATION.ROLE_NAME.MIN, maxLength: VALIDATION.ROLE_NAME.MAX })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.ROLE_NAME.MIN, VALIDATION.ROLE_NAME.MAX)
  roleName: string;
}
