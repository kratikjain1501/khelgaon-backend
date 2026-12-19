import { Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DatabaseService } from '../../database/database.service';
import { userDetail } from '../../database/schema';
import { UpsertUserDetailDto } from './dto/upsert-user-detail.dto';

@Injectable()
export class UserDetailService {
  constructor(private readonly databaseService: DatabaseService) {}

  async findByUserId(userId: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(userDetail)
      .where(eq(userDetail.userId, userId))
      .limit(1);

    return record ?? null;
  }

  async upsertForUser(dto: UpsertUserDetailDto) {
    const now = new Date();
    const [existing] = await this.databaseService.db
      .select()
      .from(userDetail)
      .where(eq(userDetail.userId, dto.userId))
      .limit(1);

    const detailValues = {
      name: dto.name,
      fatherName: dto.fatherName,
      correspondenceAddress: dto.correspondenceAddress ?? null,
      permanentAddress: dto.permanentAddress ?? null,
      bloodGroup: dto.bloodGroup ?? null,
      pincode: dto.pincode ?? null,
      dateOfBirth: dto.dateOfBirth ?? null,
      emergencyNumber: dto.emergencyNumber ?? null,
      occupation: dto.occupation ?? null,
      modifiedOn: now,
      ...(dto.photoUrl !== undefined ? { photoUrl: dto.photoUrl } : {}),
    };

    if (existing) {
      const [updated] = await this.databaseService.db
        .update(userDetail)
        .set(detailValues)
        .where(eq(userDetail.userId, dto.userId))
        .returning();

      return updated;
    }

    const [created] = await this.databaseService.db
      .insert(userDetail)
      .values({
        userId: dto.userId,
        ...detailValues,
        createdOn: now,
      })
      .returning();

    return created;
  }
}
