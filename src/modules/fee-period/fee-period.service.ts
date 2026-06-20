import { Injectable, NotFoundException } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { throwIfDeleteBlockedByReference } from '../../common/utils/database-delete.util';
import { feePeriod } from '../../database/schema';
import { CreateFeePeriodDto } from './dto/create-fee-period.dto';
import { UpdateFeePeriodDto } from './dto/update-fee-period.dto';

@Injectable()
export class FeePeriodService {
  constructor(private readonly databaseService: DatabaseService) {}

  private normalizePeriodName(periodName: string) {
    return periodName.trim().replace(/\s+/g, ' ');
  }

  async create(dto: CreateFeePeriodDto) {
    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(feePeriod)
      .values({
        periodName: this.normalizePeriodName(dto.periodName),
        months: dto.months,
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
      .from(feePeriod)
      .where(eq(feePeriod.isDeleted, 0))
      .orderBy(feePeriod.periodId);
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(feePeriod)
      .where(and(eq(feePeriod.periodId, id), eq(feePeriod.isDeleted, 0)));

    if (!record) {
      throw new NotFoundException(`Fee period with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateFeePeriodDto) {
    await this.findOne(id);

    const updates: Partial<typeof feePeriod.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.periodName !== undefined) {
      updates.periodName = this.normalizePeriodName(dto.periodName);
    }

    if (dto.months !== undefined) {
      updates.months = dto.months;
    }

    if (dto.isActive !== undefined) {
      updates.isActive = dto.isActive;
    }

    if (dto.modifiedBy !== undefined) {
      updates.modifiedBy = dto.modifiedBy;
    }

    const [updated] = await this.databaseService.db
      .update(feePeriod)
      .set(updates)
      .where(eq(feePeriod.periodId, id))
      .returning();

    return updated;
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(feePeriod)
        .where(eq(feePeriod.periodId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this fee period because it is linked to fees, enrollments, or other records.',
      );
    }
  }
}
