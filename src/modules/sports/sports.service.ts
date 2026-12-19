import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, ne } from 'drizzle-orm';
import { VALIDATION } from '../../common/constants/validation.constants';
import { DatabaseService } from '../../database/database.service';
import { throwIfDeleteBlockedByReference } from '../../common/utils/database-delete.util';
import { sports } from '../../database/schema';
import { CreateSportsDto } from './dto/create-sports.dto';
import { UpdateSportsDto } from './dto/update-sports.dto';

@Injectable()
export class SportsService {
  constructor(private readonly databaseService: DatabaseService) {}

  private normalizeSportsName(sportsName: string) {
    return sportsName.trim().replace(/\s+/g, ' ');
  }

  private normalizeRegistrationFee(registrationFee: string) {
    const numericFee = Number(registrationFee);

    if (
      Number.isNaN(numericFee) ||
      numericFee < VALIDATION.REGISTRATION_FEE.MIN ||
      numericFee > VALIDATION.REGISTRATION_FEE.MAX
    ) {
      throw new BadRequestException(
        `Registration fee must be between ${VALIDATION.REGISTRATION_FEE.MIN} and ${VALIDATION.REGISTRATION_FEE.MAX}`,
      );
    }

    return numericFee.toFixed(2);
  }

  private async ensureUniqueSportsName(
    sportsName: string,
    excludeSportsId?: number,
  ) {
    const conditions = [
      eq(sports.sportsName, sportsName),
      eq(sports.isDeleted, 0),
    ];

    if (excludeSportsId !== undefined) {
      conditions.push(ne(sports.sportsId, excludeSportsId));
    }

    const [existing] = await this.databaseService.db
      .select({ sportsId: sports.sportsId })
      .from(sports)
      .where(and(...conditions))
      .limit(1);

    if (existing) {
      throw new ConflictException(`Sport "${sportsName}" already exists`);
    }
  }

  async create(dto: CreateSportsDto) {
    const normalizedName = this.normalizeSportsName(dto.sportsName);
    await this.ensureUniqueSportsName(normalizedName);

    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(sports)
      .values({
        sportsName: normalizedName,
        capacity: dto.capacity,
        registrationFee: this.normalizeRegistrationFee(dto.registrationFee),
        imageUrl: dto.imageUrl?.trim() || null,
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
      .from(sports)
      .where(eq(sports.isDeleted, 0))
      .orderBy(sports.sportsId);
  }

  async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(sports)
      .where(and(eq(sports.sportsId, id), eq(sports.isDeleted, 0)));

    if (!record) {
      throw new NotFoundException(`Sport with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateSportsDto) {
    await this.findOne(id);

    const updates: Partial<typeof sports.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.sportsName !== undefined) {
      const normalizedName = this.normalizeSportsName(dto.sportsName);
      await this.ensureUniqueSportsName(normalizedName, id);
      updates.sportsName = normalizedName;
    }

    if (dto.capacity !== undefined) {
      updates.capacity = dto.capacity;
    }

    if (dto.registrationFee !== undefined) {
      updates.registrationFee = this.normalizeRegistrationFee(
        dto.registrationFee,
      );
    }

    if (dto.imageUrl !== undefined) {
      updates.imageUrl = dto.imageUrl?.trim() || null;
    }

    if (dto.isActive !== undefined) {
      updates.isActive = dto.isActive;
    }

    if (dto.modifiedBy !== undefined) {
      updates.modifiedBy = dto.modifiedBy;
    }

    const [updated] = await this.databaseService.db
      .update(sports)
      .set(updates)
      .where(eq(sports.sportsId, id))
      .returning();

    return updated;
  }

  async remove(id: number, _deletedBy?: number) {
    await this.findOne(id);

    try {
      const [deleted] = await this.databaseService.db
        .delete(sports)
        .where(eq(sports.sportsId, id))
        .returning();

      return deleted;
    } catch (error) {
      throwIfDeleteBlockedByReference(
        error,
        'Cannot delete this sport because it is linked to enrollments, fees, slots, or other records.',
      );
    }
  }
}
