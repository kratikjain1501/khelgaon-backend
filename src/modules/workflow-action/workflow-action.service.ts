import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, ne } from 'drizzle-orm';
import { INITIAL_PHASE_LOCK_MASTER_DATA } from '../../common/constants/initial-phase.constants';
import {
  ACTIVE_BOOKING_WORKFLOW_ACTION_NAMES,
  WORKFLOW_ACTION_ALIASES,
  WORKFLOW_ACTION_CODE_ALIASES,
  WORKFLOW_ACTION_NAMES,
  type WorkflowActionName,
} from '../../common/constants/workflow-action.constants';
import { throwIfDeleteBlockedByReference } from '../../common/utils/database-delete.util';
import { DatabaseService } from '../../database/database.service';
import { workflowAction } from '../../database/schema';
import { CreateWorkflowActionDto } from './dto/create-workflow-action.dto';
import { UpdateWorkflowActionDto } from './dto/update-workflow-action.dto';

@Injectable()
export class WorkflowActionService {
  constructor(private readonly databaseService: DatabaseService) {}

  private readonly actionIdCache = new Map<string, number>();

  private clearActionCache() {
    this.actionIdCache.clear();
  }

  private assertDeletableAction(record: { isSystem: number; name: string }) {
    if (record.isSystem === 1) {
      throw new ConflictException(
        `Workflow action "${record.name}" is required by the system and cannot be deleted.`,
      );
    }
  }

  private normalizeName(name: string) {
    return name.trim().replace(/\s+/g, ' ');
  }

  private matchesCanonicalAction(
    input: string,
    canonical: WorkflowActionName,
  ): boolean {
    const normalizedInput = this.normalizeName(input);
    const aliases = WORKFLOW_ACTION_ALIASES[canonical];

    return (
      this.normalizeName(canonical) === normalizedInput ||
      aliases.some((alias) => this.normalizeName(alias) === normalizedInput)
    );
  }

  private async ensureUniqueName(name: string, excludeId?: number) {
    const conditions = [eq(workflowAction.name, name)];

    if (excludeId !== undefined) {
      conditions.push(ne(workflowAction.id, excludeId));
    }

    const [existing] = await this.databaseService.db
      .select({ id: workflowAction.id })
      .from(workflowAction)
      .where(and(...conditions))
      .limit(1);

    if (existing) {
      throw new ConflictException(`Workflow action "${name}" already exists`);
    }
  }

  async create(dto: CreateWorkflowActionDto) {
    if (INITIAL_PHASE_LOCK_MASTER_DATA) {
      throw new BadRequestException(
        'Workflow actions cannot be added during the initial phase.',
      );
    }

    const normalizedName = this.normalizeName(dto.name);
    await this.ensureUniqueName(normalizedName);

    const [created] = await this.databaseService.db
      .insert(workflowAction)
      .values({ name: normalizedName })
      .returning();

    this.clearActionCache();
    return created;
  }

  async findByName(name: WorkflowActionName | string) {
    const id = await this.resolveActionId(name);
    return this.findOne(id);
  }

  async resolveActionId(name: WorkflowActionName | string) {
    const normalizedName = this.normalizeName(name);
    const cached = this.actionIdCache.get(normalizedName);

    if (cached !== undefined) {
      return cached;
    }

    for (const canonical of Object.values(
      WORKFLOW_ACTION_NAMES,
    ) as WorkflowActionName[]) {
      if (!this.matchesCanonicalAction(normalizedName, canonical)) {
        continue;
      }

      for (const code of WORKFLOW_ACTION_CODE_ALIASES[canonical]) {
        const [record] = await this.databaseService.db
          .select()
          .from(workflowAction)
          .where(eq(workflowAction.code, code))
          .limit(1);

        if (record) {
          this.actionIdCache.set(normalizedName, record.id);
          return record.id;
        }
      }
    }

    const [customAction] = await this.databaseService.db
      .select()
      .from(workflowAction)
      .where(eq(workflowAction.name, normalizedName))
      .limit(1);

    if (customAction) {
      this.actionIdCache.set(normalizedName, customAction.id);
      return customAction.id;
    }

    throw new NotFoundException(`Workflow action "${normalizedName}" not found`);
  }

  /**
   * Statuses that hold a slot (pending review or approved). Cancelled / rejected /
   * rescheduled must not appear here or the slot stays blocked incorrectly.
   * Legacy numeric codes (0, 1, 3) are omitted: migrations map them to workflow
   * ids, and id 3 often equals Cancelled after seed order.
   */
  async resolveActiveBookingStatusIds() {
    const resolvedIds: number[] = [];

    for (const name of ACTIVE_BOOKING_WORKFLOW_ACTION_NAMES) {
      try {
        resolvedIds.push(await this.resolveActionId(name));
      } catch {
        // Keep slot lookup working when optional workflow actions are not seeded yet.
      }
    }

    return [...new Set(resolvedIds)];
  }

  async resolveBookingWorkflowActionIds() {
    return {
      forwardForApprovalId: await this.resolveActionId(
        WORKFLOW_ACTION_NAMES.FORWARD_FOR_APPROVAL,
      ),
      approvedId: await this.resolveActionId(WORKFLOW_ACTION_NAMES.APPROVED),
      rejectedId: await this.resolveActionId(WORKFLOW_ACTION_NAMES.REJECTED),
      cancelledId: await this.resolveActionId(WORKFLOW_ACTION_NAMES.CANCELLED),
      rescheduledId: await this.resolveActionId(
        WORKFLOW_ACTION_NAMES.RESCHEDULED,
      ),
    };
  }

  async findAll() {
    return this.databaseService.db
      .select()
      .from(workflowAction)
      .orderBy(workflowAction.id);
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(workflowAction)
      .where(eq(workflowAction.id, id));

    if (!record) {
      throw new NotFoundException(`Workflow action with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateWorkflowActionDto) {
    await this.findOne(id);

    const updates: Partial<typeof workflowAction.$inferInsert> = {};

    if (dto.name !== undefined) {
      const normalizedName = this.normalizeName(dto.name);
      await this.ensureUniqueName(normalizedName, id);
      updates.name = normalizedName;
    }

    const [updated] = await this.databaseService.db
      .update(workflowAction)
      .set(updates)
      .where(eq(workflowAction.id, id))
      .returning();

    this.clearActionCache();
    return updated;
  }

  async remove(id: number) {
    if (INITIAL_PHASE_LOCK_MASTER_DATA) {
      throw new BadRequestException(
        'Workflow actions cannot be deleted during the initial phase.',
      );
    }

    const current = await this.findOne(id);
    this.assertDeletableAction(current);

    try {
      const [deleted] = await this.databaseService.db
        .delete(workflowAction)
        .where(eq(workflowAction.id, id))
        .returning();

      this.clearActionCache();
      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this workflow action because bookings or workflow history still reference it.',
      );
    }
  }
}
