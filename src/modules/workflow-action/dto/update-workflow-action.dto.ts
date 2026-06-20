import { PartialType } from '@nestjs/swagger';
import { CreateWorkflowActionDto } from './create-workflow-action.dto';

export class UpdateWorkflowActionDto extends PartialType(CreateWorkflowActionDto) {}
