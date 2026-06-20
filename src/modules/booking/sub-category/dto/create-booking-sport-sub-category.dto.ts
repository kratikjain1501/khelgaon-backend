import { AuditCreateFieldsDto } from '../../../../common/dto/audit-fields.dto';
import { VALIDATION } from '../../../../common/constants/validation.constants';
import { TrimString } from '../../../../common/decorators/trim-string.decorator';
import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, Length, Min } from 'class-validator';

export class CreateBookingSportSubCategoryDto extends AuditCreateFieldsDto {
  @ApiProperty({
    example: 'Morning',
    minLength: VALIDATION.CATEGORY_NAME.MIN,
    maxLength: VALIDATION.CATEGORY_NAME.MAX,
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(VALIDATION.CATEGORY_NAME.MIN, VALIDATION.CATEGORY_NAME.MAX)
  categoryName: string;

  @ApiProperty({ example: 1, minimum: VALIDATION.POSITIVE_ID.MIN })
  @IsInt()
  @Min(VALIDATION.POSITIVE_ID.MIN)
  sportsId: number;
}
