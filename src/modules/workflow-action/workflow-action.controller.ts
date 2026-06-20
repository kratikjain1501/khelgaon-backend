import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { CreateWorkflowActionDto } from './dto/create-workflow-action.dto';
import { UpdateWorkflowActionDto } from './dto/update-workflow-action.dto';
import { WorkflowActionService } from './workflow-action.service';

@ApiTags('workflow-actions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.MASTER_DATA_MANAGE)
@Controller('workflow-actions')
export class WorkflowActionController {
  constructor(private readonly workflowActionService: WorkflowActionService) {}

  @Post()
  @ApiOperation({ summary: 'Create a workflow action (Super Admin only)' })
  create(@Body() dto: CreateWorkflowActionDto) {
    return this.workflowActionService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all workflow actions (Super Admin only)' })
  findAll() {
    return this.workflowActionService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a workflow action by id (Super Admin only)' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.workflowActionService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a workflow action (Super Admin only)' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateWorkflowActionDto,
  ) {
    return this.workflowActionService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a workflow action (Super Admin only)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.workflowActionService.remove(id);
  }
}
