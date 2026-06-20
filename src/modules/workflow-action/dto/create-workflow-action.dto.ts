import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { TrimString } from '../../../common/decorators/trim-string.decorator';

export class CreateWorkflowActionDto {
  @ApiProperty({
    example: 'Confirmed',
    minLength: VALIDATION.WORKFLOW_ACTION_NAME.MIN,
    maxLength: VALIDATION.WORKFLOW_ACTION_NAME.MAX,
  })
  @TrimString()
  @IsString()
  @IsNotEmpty()
  @Length(
    VALIDATION.WORKFLOW_ACTION_NAME.MIN,
    VALIDATION.WORKFLOW_ACTION_NAME.MAX,
  )
  name: string;
}
