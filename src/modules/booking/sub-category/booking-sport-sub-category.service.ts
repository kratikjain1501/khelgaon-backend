import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, ne } from 'drizzle-orm';
import { DatabaseService } from '../../../database/database.service';
import { throwIfDeleteBlockedByReference } from '../../../common/utils/database-delete.util';
import { bookingSport, bookingSportSubCategory } from '../../../database/schema';
import { BookingSportService } from '../sport/booking-sport.service';
import { CreateBookingSportSubCategoryDto } from './dto/create-booking-sport-sub-category.dto';
import { UpdateBookingSportSubCategoryDto } from './dto/update-booking-sport-sub-category.dto';

@Injectable()
export class BookingSportSubCategoryService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly bookingSportService: BookingSportService,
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
      eq(bookingSportSubCategory.categoryName, categoryName),
      eq(bookingSportSubCategory.sportsId, sportsId),
      eq(bookingSportSubCategory.isDeleted, 0),
    ];

    if (excludeCategoryId !== undefined) {
      conditions.push(
        ne(bookingSportSubCategory.categoryId, excludeCategoryId),
      );
    }

    const [existing] = await this.databaseService.db
      .select({ categoryId: bookingSportSubCategory.categoryId })
      .from(bookingSportSubCategory)
      .where(and(...conditions))
      .limit(1);

    if (existing) {
      throw new ConflictException(
        `Sub-category "${categoryName}" already exists for this booking sport`,
      );
    }
  }

  async create(dto: CreateBookingSportSubCategoryDto) {
    await this.bookingSportService.findOne(dto.sportsId);

    const normalizedName = this.normalizeCategoryName(dto.categoryName);
    await this.ensureUniqueCategoryName(normalizedName, dto.sportsId);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(bookingSportSubCategory)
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
        categoryId: bookingSportSubCategory.categoryId,
        categoryName: bookingSportSubCategory.categoryName,
        sportsId: bookingSportSubCategory.sportsId,
        sportsName: bookingSport.sportsName,
        isActive: bookingSportSubCategory.isActive,
        isDeleted: bookingSportSubCategory.isDeleted,
        createdOn: bookingSportSubCategory.createdOn,
        modifiedOn: bookingSportSubCategory.modifiedOn,
      })
      .from(bookingSportSubCategory)
      .innerJoin(
        bookingSport,
        and(
          eq(bookingSportSubCategory.sportsId, bookingSport.sportsId),
          eq(bookingSport.isDeleted, 0),
        ),
      )
      .where(eq(bookingSportSubCategory.isDeleted, 0))
      .orderBy(bookingSportSubCategory.categoryId);
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select({
        categoryId: bookingSportSubCategory.categoryId,
        categoryName: bookingSportSubCategory.categoryName,
        sportsId: bookingSportSubCategory.sportsId,
        sportsName: bookingSport.sportsName,
        isActive: bookingSportSubCategory.isActive,
        isDeleted: bookingSportSubCategory.isDeleted,
        createdOn: bookingSportSubCategory.createdOn,
        modifiedOn: bookingSportSubCategory.modifiedOn,
      })
      .from(bookingSportSubCategory)
      .innerJoin(
        bookingSport,
        and(
          eq(bookingSportSubCategory.sportsId, bookingSport.sportsId),
          eq(bookingSport.isDeleted, 0),
        ),
      )
      .where(
        and(
          eq(bookingSportSubCategory.categoryId, id),
          eq(bookingSportSubCategory.isDeleted, 0),
        ),
      );

    if (!record) {
      throw new NotFoundException(
        `Booking sport sub-category with id ${id} not found`,
      );
    }

    return record;
  }

  async update(id: number, dto: UpdateBookingSportSubCategoryDto) {
    const current = await this.findOne(id);
    const sportsId = dto.sportsId ?? current.sportsId;

    if (dto.sportsId !== undefined) {
      await this.bookingSportService.findOne(dto.sportsId);
    }

    const updates: Partial<typeof bookingSportSubCategory.$inferInsert> = {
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
      .update(bookingSportSubCategory)
      .set(updates)
      .where(eq(bookingSportSubCategory.categoryId, id));

    return this.findOne(id);
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(bookingSportSubCategory)
        .where(eq(bookingSportSubCategory.categoryId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this booking sub-category because it is linked to fees, slots, bookings, or other records.',
      );
    }
  }
}
