import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { WorkflowActionController } from './workflow-action.controller';
import { WorkflowActionService } from './workflow-action.service';

@Module({
  imports: [AuthModule],
  controllers: [WorkflowActionController],
  providers: [WorkflowActionService],
  exports: [WorkflowActionService],
})
export class WorkflowActionModule {}
