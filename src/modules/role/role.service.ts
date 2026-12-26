import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, ne } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { throwIfDeleteBlockedByReference } from '../../common/utils/database-delete.util';
import { INITIAL_PHASE_LOCK_MASTER_DATA } from '../../common/constants/initial-phase.constants';
import { isSystemSeededRole } from '../../common/constants/role.constants';
import { role } from '../../database/schema';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

@Injectable()
export class RoleService {
  constructor(private readonly databaseService: DatabaseService) {}

  private normalizeRoleName(roleName: string) {
    return roleName.trim().replace(/\s+/g, ' ');
  }

  private async ensureUniqueRoleName(roleName: string, excludeRoleId?: number) {
    const conditions = [eq(role.roleName, roleName), eq(role.isDeleted, 0)];

    if (excludeRoleId !== undefined) {
      conditions.push(ne(role.roleId, excludeRoleId));
    }

    const [existing] = await this.databaseService.db
      .select({ roleId: role.roleId })
      .from(role)
      .where(and(...conditions))
      .limit(1);

    if (existing) {
      throw new ConflictException(`Role "${roleName}" already exists`);
    }
  }

  async create(dto: CreateRoleDto) {
    if (INITIAL_PHASE_LOCK_MASTER_DATA) {
      throw new BadRequestException(
        'New roles cannot be added during the initial phase.',
      );
    }

    const normalizedName = this.normalizeRoleName(dto.roleName);
    await this.ensureUniqueRoleName(normalizedName);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(role)
      .values({
        roleName: normalizedName,
        isActive: dto.isActive ?? 1,
        createdBy: dto.createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return created;
  }

  async findAll() {
    return this.databaseService.db
      .select()
      .from(role)
      .where(eq(role.isDeleted, 0))
      .orderBy(role.roleId);
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(role)
      .where(and(eq(role.roleId, id), eq(role.isDeleted, 0)));

    if (!record) {
      throw new NotFoundException(`Role with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateRoleDto) {
    const current = await this.findOne(id);

    const updates: Partial<typeof role.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.roleName !== undefined) {
      const normalizedName = this.normalizeRoleName(dto.roleName);

      if (
        isSystemSeededRole(current.roleName) &&
        normalizedName !== current.roleName
      ) {
        throw new BadRequestException(
          'System role names cannot be changed',
        );
      }

      await this.ensureUniqueRoleName(normalizedName, id);
      updates.roleName = normalizedName;
    }

    if (dto.isActive !== undefined) {
      updates.isActive = dto.isActive;
    }

    if (dto.modifiedBy !== undefined) {
      updates.modifiedBy = dto.modifiedBy;
    }

    const [updated] = await this.databaseService.db
      .update(role)
      .set(updates)
      .where(eq(role.roleId, id))
      .returning();

    return updated;
  }

  async remove(id: number, _deletedBy?: number) {
    if (INITIAL_PHASE_LOCK_MASTER_DATA) {
      throw new BadRequestException(
        'Roles cannot be deleted during the initial phase.',
      );
    }

    const current = await this.findOne(id);

    if (isSystemSeededRole(current.roleName)) {
      throw new BadRequestException('System roles cannot be deleted');
    }

    try {
      const [deleted] = await this.databaseService.db
        .delete(role)
        .where(eq(role.roleId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this role because it is assigned to users or linked to other records.',
      );
    }
  }
}
