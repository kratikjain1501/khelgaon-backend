import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, ne } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { throwIfDeleteBlockedByReference } from '../../common/utils/database-delete.util';
import { sports, sportsSubCategory } from '../../database/schema';
import { SportsService } from '../sports/sports.service';
import { CreateSportsSubCategoryDto } from './dto/create-sports-sub-category.dto';
import { UpdateSportsSubCategoryDto } from './dto/update-sports-sub-category.dto';

@Injectable()
export class SportsSubCategoryService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly sportsService: SportsService,
  ) {}

  private normalizeCategoryName(categoryName: string) {
    return categoryName.trim().replace(/\s+/g, ' ');
  }

  private async ensureUniqueCategoryName(
    categoryName: string,
    sportsId: number,
    excludeCategoryId?: number,
  ) {
    const conditions = [
      eq(sportsSubCategory.categoryName, categoryName),
      eq(sportsSubCategory.sportsId, sportsId),
      eq(sportsSubCategory.isDeleted, 0),
    ];

    if (excludeCategoryId !== undefined) {
      conditions.push(ne(sportsSubCategory.categoryId, excludeCategoryId));
    }

    const [existing] = await this.databaseService.db
      .select({ categoryId: sportsSubCategory.categoryId })
      .from(sportsSubCategory)
      .where(and(...conditions))
      .limit(1);

    if (existing) {
      throw new ConflictException(
        `Sub-category "${categoryName}" already exists for this sport`,
      );
    }
  }

  async create(dto: CreateSportsSubCategoryDto) {
    await this.sportsService.findOne(dto.sportsId);

    const normalizedName = this.normalizeCategoryName(dto.categoryName);
    await this.ensureUniqueCategoryName(normalizedName, dto.sportsId);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(sportsSubCategory)
      .values({
        categoryName: normalizedName,
        sportsId: dto.sportsId,
        isActive: dto.isActive ?? 1,
        createdBy: dto.createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return this.findOne(created.categoryId);
  }

  async findAll() {
    return this.databaseService.db
      .select({
        categoryId: sportsSubCategory.categoryId,
        categoryName: sportsSubCategory.categoryName,
        sportsId: sportsSubCategory.sportsId,
        sportsName: sports.sportsName,
        isActive: sportsSubCategory.isActive,
        isDeleted: sportsSubCategory.isDeleted,
        createdOn: sportsSubCategory.createdOn,
        modifiedOn: sportsSubCategory.modifiedOn,
      })
      .from(sportsSubCategory)
      .innerJoin(
        sports,
        and(
          eq(sportsSubCategory.sportsId, sports.sportsId),
          eq(sports.isDeleted, 0),
        ),
      )
      .where(eq(sportsSubCategory.isDeleted, 0))
      .orderBy(sportsSubCategory.categoryId);
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select({
        categoryId: sportsSubCategory.categoryId,
        categoryName: sportsSubCategory.categoryName,
        sportsId: sportsSubCategory.sportsId,
        sportsName: sports.sportsName,
        isActive: sportsSubCategory.isActive,
        isDeleted: sportsSubCategory.isDeleted,
        createdOn: sportsSubCategory.createdOn,
        modifiedOn: sportsSubCategory.modifiedOn,
      })
      .from(sportsSubCategory)
      .innerJoin(
        sports,
        and(
          eq(sportsSubCategory.sportsId, sports.sportsId),
          eq(sports.isDeleted, 0),
        ),
      )
      .where(
        and(
          eq(sportsSubCategory.categoryId, id),
          eq(sportsSubCategory.isDeleted, 0),
        ),
      );

    if (!record) {
      throw new NotFoundException(
        `Sports sub-category with id ${id} not found`,
      );
    }

    return record;
  }

  async update(id: number, dto: UpdateSportsSubCategoryDto) {
    const current = await this.findOne(id);
    const sportsId = dto.sportsId ?? current.sportsId;

    if (dto.sportsId !== undefined) {
      await this.sportsService.findOne(dto.sportsId);
    }

    const updates: Partial<typeof sportsSubCategory.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.categoryName !== undefined) {
      const normalizedName = this.normalizeCategoryName(dto.categoryName);
      await this.ensureUniqueCategoryName(normalizedName, sportsId, id);
      updates.categoryName = normalizedName;
    } else if (dto.sportsId !== undefined && dto.sportsId !== current.sportsId) {
      await this.ensureUniqueCategoryName(current.categoryName, sportsId, id);
    }

    if (dto.sportsId !== undefined) {
      updates.sportsId = dto.sportsId;
    }

    if (dto.isActive !== undefined) {
      updates.isActive = dto.isActive;
    }

    if (dto.modifiedBy !== undefined) {
      updates.modifiedBy = dto.modifiedBy;
    }

    await this.databaseService.db
      .update(sportsSubCategory)
      .set(updates)
      .where(eq(sportsSubCategory.categoryId, id));

    return this.findOne(id);
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(sportsSubCategory)
        .where(eq(sportsSubCategory.categoryId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this sub-category because it is linked to fees, slots, enrollments, or other records.',
      );
    }
  }
}
