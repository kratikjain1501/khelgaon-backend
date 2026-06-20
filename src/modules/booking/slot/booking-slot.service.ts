import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, inArray, isNull, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  buildBookedSlotWindows,
  isSlotWindowAvailable,
} from '../../../common/utils/booking-slot-availability.util';
import { DatabaseService } from '../../../database/database.service';
import { throwIfDeleteBlockedByReference } from '../../../common/utils/database-delete.util';
import {
  bookingSlot,
  bookingSport,
  bookingSportSubCategory,
  bookings,
} from '../../../database/schema';
import {
  isBookingDateInPast,
  isEndTimeAfterStartTime,
  isSlotBookableForDate,
  parseTimeToMinutes,
} from '../../../common/utils/booking-slot-time.util';
import { WorkflowActionService } from '../../workflow-action/workflow-action.service';
import { BookingSportService } from '../sport/booking-sport.service';
import { BookingSportSubCategoryService } from '../sub-category/booking-sport-sub-category.service';
import { CreateBookingSlotDto } from './dto/create-booking-slot.dto';
import { UpdateBookingSlotDto } from './dto/update-booking-slot.dto';

const rescheduledBookingSlot = alias(bookingSlot, 'rescheduled_booking_slot');

@Injectable()
export class BookingSlotService {
  constructor(
    private readonly databaseService: DatabaseService,
    private readonly bookingSportService: BookingSportService,
    private readonly bookingSportSubCategoryService: BookingSportSubCategoryService,
    private readonly workflowActionService: WorkflowActionService,
  ) {}

  private readonly slotSelectFields = {
    slotId: bookingSlot.slotId,
    sportsId: bookingSlot.sportsId,
    sportsName: bookingSport.sportsName,
    description: bookingSlot.description,
    startTime: bookingSlot.startTime,
    endTime: bookingSlot.endTime,
    categoryId: bookingSlot.categoryId,
    categoryName: bookingSportSubCategory.categoryName,
    isActive: bookingSlot.isActive,
    isDeleted: bookingSlot.isDeleted,
    createdOn: bookingSlot.createdOn,
    modifiedOn: bookingSlot.modifiedOn,
  };

  private normalizeDescription(description: string) {
    return description.trim().replace(/\s+/g, ' ');
  }

  private assertValidSlotTimes(startTime: string, endTime: string) {
    if (!isEndTimeAfterStartTime(startTime, endTime)) {
      throw new BadRequestException(
        'Slot end time must be after start time',
      );
    }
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

  private buildSlotQuery() {
    return this.databaseService.db
      .select(this.slotSelectFields)
      .from(bookingSlot)
      .innerJoin(
        bookingSport,
        and(
          eq(bookingSlot.sportsId, bookingSport.sportsId),
          eq(bookingSport.isDeleted, 0),
        ),
      )
      .leftJoin(
        bookingSportSubCategory,
        and(
          eq(bookingSlot.categoryId, bookingSportSubCategory.categoryId),
          eq(bookingSportSubCategory.isDeleted, 0),
        ),
      );
  }

  async create(dto: CreateBookingSlotDto) {
    await this.bookingSportService.findOne(dto.sportsId);
    await this.validateCategoryForSport(dto.categoryId, dto.sportsId);
    this.assertValidSlotTimes(dto.startTime, dto.endTime);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(bookingSlot)
      .values({
        sportsId: dto.sportsId,
        description: this.normalizeDescription(dto.description),
        startTime: dto.startTime,
        endTime: dto.endTime,
        categoryId: dto.categoryId ?? null,
        isActive: dto.isActive ?? 1,
        createdBy: dto.createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return this.findOne(created.slotId);
  }

  private async fetchActiveBookingOccupancy(
    sportsId: number,
    bookingDate: string,
  ) {
    const activeStatusIds =
      await this.workflowActionService.resolveActiveBookingStatusIds();

    return this.databaseService.db
      .select({
        bookingId: bookings.bookingId,
        slotId: bookings.slotId,
        bookingDate: bookings.bookingDate,
        rescheduledSlotId: bookings.rescheduledSlotId,
        rescheduledDate: bookings.rescheduledDate,
        slotStartTime: bookingSlot.startTime,
        slotEndTime: bookingSlot.endTime,
        rescheduledStartTime: rescheduledBookingSlot.startTime,
        rescheduledEndTime: rescheduledBookingSlot.endTime,
      })
      .from(bookings)
      .leftJoin(bookingSlot, eq(bookings.slotId, bookingSlot.slotId))
      .leftJoin(
        rescheduledBookingSlot,
        eq(bookings.rescheduledSlotId, rescheduledBookingSlot.slotId),
      )
      .where(
        and(
          eq(bookings.sportsId, sportsId),
          inArray(bookings.status, activeStatusIds),
          or(
            eq(bookings.bookingDate, bookingDate),
            eq(bookings.rescheduledDate, bookingDate),
          )!,
        ),
      );
  }

  async isSlotAvailableForBooking(
    sportsId: number,
    slotId: number,
    bookingDate: string,
    excludeBookingId?: number,
  ) {
    const slot = await this.findOne(slotId);

    if (slot.sportsId !== sportsId) {
      return false;
    }

    if (!isSlotBookableForDate(bookingDate, String(slot.endTime))) {
      return false;
    }

    const occupied = await this.fetchActiveBookingOccupancy(
      sportsId,
      bookingDate,
    );
    const bookedWindows = buildBookedSlotWindows(
      occupied,
      bookingDate,
      excludeBookingId,
    );

    return isSlotWindowAvailable(
      {
        slotId,
        startTime: String(slot.startTime),
        endTime: String(slot.endTime),
      },
      bookedWindows,
    );
  }

  async findActiveForBooking(
    sportsId: number,
    categoryId?: number | null,
    bookingDate?: string,
  ) {
    await this.bookingSportService.findOne(sportsId);

    const conditions = [
      eq(bookingSlot.sportsId, sportsId),
      eq(bookingSlot.isDeleted, 0),
      eq(bookingSlot.isActive, 1),
    ];

    if (categoryId !== undefined && categoryId !== null) {
      conditions.push(
        or(
          eq(bookingSlot.categoryId, categoryId),
          isNull(bookingSlot.categoryId),
        )!,
      );
    }

    const slots = await this.buildSlotQuery()
      .where(and(...conditions))
      .orderBy(bookingSlot.slotId);

    if (!bookingDate) {
      return slots;
    }

    if (isBookingDateInPast(bookingDate)) {
      return [];
    }

    const occupied = await this.fetchActiveBookingOccupancy(
      sportsId,
      bookingDate,
    );
    const bookedWindows = buildBookedSlotWindows(occupied, bookingDate);

    const availableSlots = slots.filter((slot) => {
      const candidate = {
        slotId: slot.slotId,
        startTime: String(slot.startTime),
        endTime: String(slot.endTime),
      };

      return (
        isSlotWindowAvailable(candidate, bookedWindows) &&
        isSlotBookableForDate(bookingDate, candidate.endTime)
      );
    });

    return availableSlots.sort(
      (left, right) =>
        parseTimeToMinutes(String(left.startTime)) -
        parseTimeToMinutes(String(right.startTime)),
    );
  }

  async findAll() {
    return this.buildSlotQuery()
      .where(eq(bookingSlot.isDeleted, 0))
      .orderBy(bookingSlot.slotId);
  }

  async findOne(id: number) {
    const [record] = await this.buildSlotQuery().where(
      and(eq(bookingSlot.slotId, id), eq(bookingSlot.isDeleted, 0)),
    );

    if (!record) {
      throw new NotFoundException(`Booking slot with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateBookingSlotDto) {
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

    const updates: Partial<typeof bookingSlot.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.sportsId !== undefined) {
      updates.sportsId = dto.sportsId;
    }

    if (dto.description !== undefined) {
      updates.description = this.normalizeDescription(dto.description);
    }

    const nextStartTime = dto.startTime ?? String(current.startTime);
    const nextEndTime = dto.endTime ?? String(current.endTime);

    if (dto.startTime !== undefined || dto.endTime !== undefined) {
      this.assertValidSlotTimes(nextStartTime, nextEndTime);
    }

    if (dto.startTime !== undefined) {
      updates.startTime = dto.startTime;
    }

    if (dto.endTime !== undefined) {
      updates.endTime = dto.endTime;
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
      .update(bookingSlot)
      .set(updates)
      .where(eq(bookingSlot.slotId, id));

    return this.findOne(id);
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(bookingSlot)
        .where(eq(bookingSlot.slotId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this booking slot because it is linked to bookings or other records.',
      );
    }
  }
}
