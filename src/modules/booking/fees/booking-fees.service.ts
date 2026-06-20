import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { VALIDATION } from '../../../common/constants/validation.constants';
import { throwIfDeleteBlockedByReference } from '../../../common/utils/database-delete.util';
import { DatabaseService } from '../../../database/database.service';
import {
  bookingFees,
  bookingSport,
  bookingSportSubCategory,
} from '../../../database/schema';
import { BookingSportService } from '../sport/booking-sport.service';
import { BookingSportSubCategoryService } from '../sub-category/booking-sport-sub-category.service';
import { CreateBookingFeesDto } from './dto/create-booking-fees.dto';
import { UpdateBookingFeesDto } from './dto/update-booking-fees.dto';

@Injectable()
export class BookingFeesService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly bookingSportService: BookingSportService,
    private readonly bookingSportSubCategoryService: BookingSportSubCategoryService,
  ) {}

  private readonly feesSelectFields = {
    feeId: bookingFees.feeId,
    sportsId: bookingFees.sportsId,
    sportsName: bookingSport.sportsName,
    categoryId: bookingFees.categoryId,
    categoryName: bookingSportSubCategory.categoryName,
    amount: bookingFees.amount,
    isActive: bookingFees.isActive,
    isDeleted: bookingFees.isDeleted,
    createdOn: bookingFees.createdOn,
    modifiedOn: bookingFees.modifiedOn,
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

    const category =
      await this.bookingSportSubCategoryService.findOne(categoryId);

    if (category.sportsId !== sportsId) {
      throw new BadRequestException(
        'Selected sub-category does not belong to the chosen booking sport',
      );
    }
  }

  private buildFeesQuery() {
    return this.databaseService.db
      .select(this.feesSelectFields)
      .from(bookingFees)
      .innerJoin(
        bookingSport,
        and(
          eq(bookingFees.sportsId, bookingSport.sportsId),
          eq(bookingSport.isDeleted, 0),
        ),
      )
      .leftJoin(
        bookingSportSubCategory,
        and(
          eq(bookingFees.categoryId, bookingSportSubCategory.categoryId),
          eq(bookingSportSubCategory.isDeleted, 0),
        ),
      );
  }

  async create(dto: CreateBookingFeesDto) {
    await this.bookingSportService.findOne(dto.sportsId);
    await this.validateCategoryForSport(dto.categoryId, dto.sportsId);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(bookingFees)
      .values({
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
      .where(eq(bookingFees.isDeleted, 0))
      .orderBy(bookingFees.feeId);
  }

  async findOne(id: number) {
    const [record] = await this.buildFeesQuery().where(
      and(eq(bookingFees.feeId, id), eq(bookingFees.isDeleted, 0)),
    );

    if (!record) {
      throw new NotFoundException(`Booking fee with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateBookingFeesDto) {
    const current = await this.findOne(id);
    const sportsId = dto.sportsId ?? current.sportsId;

    if (dto.sportsId !== undefined) {
      await this.bookingSportService.findOne(dto.sportsId);
    }

    if (dto.categoryId !== undefined) {
      if (dto.categoryId !== null) {
        await this.validateCategoryForSport(dto.categoryId, sportsId);
      }
    } else if (dto.sportsId !== undefined && current.categoryId) {
      await this.validateCategoryForSport(current.categoryId, sportsId);
    }

    const updates: Partial<typeof bookingFees.$inferInsert> = {
      modifiedOn: new Date(),
    };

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
      .update(bookingFees)
      .set(updates)
      .where(eq(bookingFees.feeId, id));

    return this.findOne(id);
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(bookingFees)
        .where(eq(bookingFees.feeId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this booking fee because it is linked to other records.',
      );
    }
  }
}
