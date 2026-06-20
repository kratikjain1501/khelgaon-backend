import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, ne } from 'drizzle-orm';
import { DatabaseService } from '../../../database/database.service';
import { throwIfDeleteBlockedByReference } from '../../../common/utils/database-delete.util';
import { bookingSport } from '../../../database/schema';
import { CreateBookingSportDto } from './dto/create-booking-sport.dto';
import { UpdateBookingSportDto } from './dto/update-booking-sport.dto';

@Injectable()
export class BookingSportService {
  constructor(private readonly databaseService: DatabaseService) {}

  private normalizeSportsName(sportsName: string) {
    return sportsName.trim().replace(/\s+/g, ' ');
  }

  private async ensureUniqueSportsName(
    sportsName: string,
    excludeSportsId?: number,
  ) {
    const conditions = [
      eq(bookingSport.sportsName, sportsName),
      eq(bookingSport.isDeleted, 0),
    ];

    if (excludeSportsId !== undefined) {
      conditions.push(ne(bookingSport.sportsId, excludeSportsId));
    }

    const [existing] = await this.databaseService.db
      .select({ sportsId: bookingSport.sportsId })
      .from(bookingSport)
      .where(and(...conditions))
      .limit(1);

    if (existing) {
      throw new ConflictException(`Booking sport "${sportsName}" already exists`);
    }
  }

  async create(dto: CreateBookingSportDto) {
    const normalizedName = this.normalizeSportsName(dto.sportsName);
    await this.ensureUniqueSportsName(normalizedName);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(bookingSport)
      .values({
        sportsName: normalizedName,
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
      .from(bookingSport)
      .where(eq(bookingSport.isDeleted, 0))
      .orderBy(bookingSport.sportsId);
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(bookingSport)
      .where(and(eq(bookingSport.sportsId, id), eq(bookingSport.isDeleted, 0)));

    if (!record) {
      throw new NotFoundException(`Booking sport with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateBookingSportDto) {
    await this.findOne(id);

    const updates: Partial<typeof bookingSport.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.sportsName !== undefined) {
      const normalizedName = this.normalizeSportsName(dto.sportsName);
      await this.ensureUniqueSportsName(normalizedName, id);
      updates.sportsName = normalizedName;
    }

    if (dto.isActive !== undefined) {
      updates.isActive = dto.isActive;
    }

    if (dto.modifiedBy !== undefined) {
      updates.modifiedBy = dto.modifiedBy;
    }

    const [updated] = await this.databaseService.db
      .update(bookingSport)
      .set(updates)
      .where(eq(bookingSport.sportsId, id))
      .returning();

    return updated;
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(bookingSport)
        .where(eq(bookingSport.sportsId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this booking sport because it is linked to bookings, fees, slots, or other records.',
      );
    }
  }
}
