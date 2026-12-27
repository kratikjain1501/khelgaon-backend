import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, isNull, or } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { throwIfDeleteBlockedByReference } from '../../common/utils/database-delete.util';
import {
  countOccupyingEnrollmentsBySlot,
  slotHasEnrollmentCapacity,
} from '../../common/utils/enrollment-slot-capacity.util';
import { slot, sports, sportsSubCategory } from '../../database/schema';
import { SportsService } from '../sports/sports.service';
import { SportsSubCategoryService } from '../sports-sub-category/sports-sub-category.service';
import { CreateSlotDto } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';

@Injectable()
export class SlotService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly sportsService: SportsService,
    private readonly sportsSubCategoryService: SportsSubCategoryService,
  ) {}

  private readonly slotSelectFields = {
    slotId: slot.slotId,
    sportsId: slot.sportsId,
    sportsName: sports.sportsName,
    description: slot.description,
    categoryId: slot.categoryId,
    categoryName: sportsSubCategory.categoryName,
    isActive: slot.isActive,
    isDeleted: slot.isDeleted,
    createdOn: slot.createdOn,
    modifiedOn: slot.modifiedOn,
  };

  private normalizeDescription(description: string) {
    return description.trim().replace(/\s+/g, ' ');
  }

  private async validateCategoryForSport(
    categoryId: number | undefined | null,
    sportsId: number,
  ) {
    if (categoryId === undefined || categoryId === null) {
      return;
    }

    const category = await this.sportsSubCategoryService.findOne(categoryId);

    if (category.sportsId !== sportsId) {
      throw new BadRequestException(
        'Selected sub-category does not belong to the chosen sport',
      );
    }
  }

  private buildSlotQuery() {
    return this.databaseService.db
      .select(this.slotSelectFields)
      .from(slot)
      .innerJoin(
        sports,
        and(eq(slot.sportsId, sports.sportsId), eq(sports.isDeleted, 0)),
      )
      .leftJoin(
        sportsSubCategory,
        and(
          eq(slot.categoryId, sportsSubCategory.categoryId),
          eq(sportsSubCategory.isDeleted, 0),
        ),
      );
  }

  async create(dto: CreateSlotDto) {
    await this.sportsService.findOne(dto.sportsId);
    await this.validateCategoryForSport(dto.categoryId, dto.sportsId);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(slot)
      .values({
        sportsId: dto.sportsId,
        description: this.normalizeDescription(dto.description),
        categoryId: dto.categoryId ?? null,
        isActive: dto.isActive ?? 1,
        createdBy: dto.createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return this.findOne(created.slotId);
  }

  async findActiveForEnrollment(
    sportsId: number,
    categoryId?: number | null,
    options?: { excludeEnrollmentId?: number },
  ) {
    const sport = await this.sportsService.findOne(sportsId);

    const conditions = [
      eq(slot.sportsId, sportsId),
      eq(slot.isDeleted, 0),
      eq(slot.isActive, 1),
    ];

    if (categoryId !== undefined && categoryId !== null) {
      conditions.push(
        or(eq(slot.categoryId, categoryId), isNull(slot.categoryId))!,
      );
    }

    const slots = await this.buildSlotQuery()
      .where(and(...conditions))
      .orderBy(slot.slotId);

    if (slots.length === 0) {
      return { slots: [], configuredSlotCount: 0, sportCapacity: sport.capacity };
    }

    const occupancy = await countOccupyingEnrollmentsBySlot(
      this.databaseService.db,
      slots.map((record) => record.slotId),
      options?.excludeEnrollmentId !== undefined
        ? { excludeEnrollmentId: options.excludeEnrollmentId }
        : undefined,
    );

    const available = slots.filter((record) =>
      slotHasEnrollmentCapacity(
        occupancy.get(record.slotId) ?? 0,
        sport.capacity,
      ),
    );

    return {
      slots: available,
      configuredSlotCount: slots.length,
      sportCapacity: sport.capacity,
    };
  }

  async findAll() {
    return this.buildSlotQuery()
      .where(eq(slot.isDeleted, 0))
      .orderBy(slot.slotId);
  }

  async findOne(id: number) {
    const [record] = await this.buildSlotQuery().where(
      and(eq(slot.slotId, id), eq(slot.isDeleted, 0)),
    );

    if (!record) {
      throw new NotFoundException(`Slot with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateSlotDto) {
    const current = await this.findOne(id);
    const sportsId = dto.sportsId ?? current.sportsId;

    if (dto.sportsId !== undefined) {
      await this.sportsService.findOne(dto.sportsId);
    }

    if (dto.categoryId !== undefined) {
      if (dto.categoryId === null) {
        // allow clearing category
      } else {
        await this.validateCategoryForSport(dto.categoryId, sportsId);
      }
    } else if (dto.sportsId !== undefined && current.categoryId) {
      await this.validateCategoryForSport(current.categoryId, sportsId);
    }

    const updates: Partial<typeof slot.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.sportsId !== undefined) {
      updates.sportsId = dto.sportsId;
    }

    if (dto.description !== undefined) {
      updates.description = this.normalizeDescription(dto.description);
    }

    if (dto.categoryId !== undefined) {
      updates.categoryId = dto.categoryId;
    }

    if (dto.isActive !== undefined) {
      updates.isActive = dto.isActive;
    }

    if (dto.modifiedBy !== undefined) {
      updates.modifiedBy = dto.modifiedBy;
    }

    await this.databaseService.db
      .update(slot)
      .set(updates)
      .where(eq(slot.slotId, id));

    return this.findOne(id);
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(slot)
        .where(eq(slot.slotId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this slot because it is linked to enrollments or other records.',
      );
    }
  }
}
