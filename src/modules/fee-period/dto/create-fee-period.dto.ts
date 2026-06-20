import { AuditCreateFieldsDto } from '../../../common/dto/audit-fields.dto';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, Length, Max, Min } from 'class-validator';

export class CreateFeePeriodDto extends AuditCreateFieldsDto {
  @ApiProperty({
    example: 'Monthly',
    minLength: VALIDATION.PERIOD_NAME.MIN,
    maxLength: VALIDATION.PERIOD_NAME.MAX,
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.PERIOD_NAME.MIN, VALIDATION.PERIOD_NAME.MAX)
  periodName: string;

  @ApiProperty({
    example: 1,
    minimum: VALIDATION.MONTHS.MIN,
    maximum: VALIDATION.MONTHS.MAX,
  })
  @IsInt()
  @Min(VALIDATION.MONTHS.MIN)
  @Max(VALIDATION.MONTHS.MAX)
  months: number;
}
