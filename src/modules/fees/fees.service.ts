import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { VALIDATION } from '../../common/constants/validation.constants';
import { throwIfDeleteBlockedByReference } from '../../common/utils/database-delete.util';
import { DatabaseService } from '../../database/database.service';
import {
  feePeriod,
  fees,
  sports,
  sportsSubCategory,
} from '../../database/schema';
import { FeePeriodService } from '../fee-period/fee-period.service';
import { SportsService } from '../sports/sports.service';
import { SportsSubCategoryService } from '../sports-sub-category/sports-sub-category.service';
import { CreateFeesDto } from './dto/create-fees.dto';
import { UpdateFeesDto } from './dto/update-fees.dto';

@Injectable()
export class FeesService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly feePeriodService: FeePeriodService,
    private readonly sportsService: SportsService,
    private readonly sportsSubCategoryService: SportsSubCategoryService,
  ) {}

  private readonly feesSelectFields = {
    feeId: fees.feeId,
    periodId: fees.periodId,
    periodName: feePeriod.periodName,
    sportsId: fees.sportsId,
    sportsName: sports.sportsName,
    categoryId: fees.categoryId,
    categoryName: sportsSubCategory.categoryName,
    amount: fees.amount,
    isActive: fees.isActive,
    isDeleted: fees.isDeleted,
    createdOn: fees.createdOn,
    modifiedOn: fees.modifiedOn,
  };

  private normalizeAmount(amount: string) {
    const numericAmount = Number(amount);

    if (
      Number.isNaN(numericAmount) ||
      numericAmount < VALIDATION.AMOUNT.MIN ||
      numericAmount > VALIDATION.AMOUNT.MAX
    ) {
      throw new BadRequestException(
        `Amount must be between ${VALIDATION.AMOUNT.MIN} and ${VALIDATION.AMOUNT.MAX}`,
      );
    }

    return numericAmount.toFixed(2);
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

  private buildFeesQuery() {
    return this.databaseService.db
      .select(this.feesSelectFields)
      .from(fees)
      .innerJoin(
        feePeriod,
        and(
          eq(fees.periodId, feePeriod.periodId),
          eq(feePeriod.isDeleted, 0),
        ),
      )
      .innerJoin(
        sports,
        and(eq(fees.sportsId, sports.sportsId), eq(sports.isDeleted, 0)),
      )
      .leftJoin(
        sportsSubCategory,
        and(
          eq(fees.categoryId, sportsSubCategory.categoryId),
          eq(sportsSubCategory.isDeleted, 0),
        ),
      );
  }

  async create(dto: CreateFeesDto) {
    await this.feePeriodService.findOne(dto.periodId);
    await this.sportsService.findOne(dto.sportsId);
    await this.validateCategoryForSport(dto.categoryId, dto.sportsId);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(fees)
      .values({
        periodId: dto.periodId,
        sportsId: dto.sportsId,
        categoryId: dto.categoryId ?? null,
        amount: this.normalizeAmount(dto.amount),
        isActive: dto.isActive ?? 1,
        createdBy: dto.createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return this.findOne(created.feeId);
  }

  async findAll() {
    return this.buildFeesQuery()
      .where(eq(fees.isDeleted, 0))
      .orderBy(fees.feeId);
  }

  async findOne(id: number) {
    const [record] = await this.buildFeesQuery().where(
      and(eq(fees.feeId, id), eq(fees.isDeleted, 0)),
    );

    if (!record) {
      throw new NotFoundException(`Fee with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateFeesDto) {
    const current = await this.findOne(id);
    const sportsId = dto.sportsId ?? current.sportsId;

    if (dto.periodId !== undefined) {
      await this.feePeriodService.findOne(dto.periodId);
    }

    if (dto.sportsId !== undefined) {
      await this.sportsService.findOne(dto.sportsId);
    }

    if (dto.categoryId !== undefined) {
      if (dto.categoryId !== null) {
        await this.validateCategoryForSport(dto.categoryId, sportsId);
      }
    } else if (dto.sportsId !== undefined && current.categoryId) {
      await this.validateCategoryForSport(current.categoryId, sportsId);
    }

    const updates: Partial<typeof fees.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.periodId !== undefined) {
      updates.periodId = dto.periodId;
    }

    if (dto.sportsId !== undefined) {
      updates.sportsId = dto.sportsId;
    }

    if (dto.categoryId !== undefined) {
      updates.categoryId = dto.categoryId;
    }

    if (dto.amount !== undefined) {
      updates.amount = this.normalizeAmount(dto.amount);
    }

    if (dto.isActive !== undefined) {
      updates.isActive = dto.isActive;
    }

    if (dto.modifiedBy !== undefined) {
      updates.modifiedBy = dto.modifiedBy;
    }

    await this.databaseService.db
      .update(fees)
      .set(updates)
      .where(eq(fees.feeId, id));

    return this.findOne(id);
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(fees)
        .where(eq(fees.feeId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this fee because it is linked to other records.',
      );
    }
  }
}
