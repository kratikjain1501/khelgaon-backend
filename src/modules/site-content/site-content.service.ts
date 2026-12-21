import { Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import type { SiteContentType } from '../../common/constants/site-content.constants';
import { DatabaseService } from '../../database/database.service';
import { siteContent } from '../../database/schema';
import { CreateSiteContentDto } from './dto/create-site-content.dto';
import { UpdateSiteContentDto } from './dto/update-site-content.dto';

@Injectable()
export class SiteContentService {
  constructor(private readonly databaseService: DatabaseService) {}

  async create(dto: CreateSiteContentDto) {
    const now = new Date();

    const [created] = await this.databaseService.db
      .insert(siteContent)
      .values({
        contentType: dto.contentType,
        title: dto.title,
        description: dto.description,
        imageUrl: dto.imageUrl || null,
        isActive: dto.isActive ?? 1,
        createdBy: dto.createdBy,
        createdOn: now,
        modifiedOn: now,
      })
      .returning();

    return created;
  }

  /** Items visible on the public website, newest first. */
  async findPublished(contentType: SiteContentType) {
    return this.databaseService.db
      .select({
        contentId: siteContent.contentId,
        contentType: siteContent.contentType,
        title: siteContent.title,
        description: siteContent.description,
        imageUrl: siteContent.imageUrl,
        createdOn: siteContent.createdOn,
      })
      .from(siteContent)
      .where(
        and(
          eq(siteContent.contentType, contentType),
          eq(siteContent.isActive, 1),
          eq(siteContent.isDeleted, 0),
        ),
      )
      .orderBy(desc(siteContent.contentId));
  }

  /** Every item of a type, including hidden ones, for the admin screens. */
  async findAllForAdmin(contentType: SiteContentType) {
    return this.databaseService.db
      .select()
      .from(siteContent)
      .where(
        and(
          eq(siteContent.contentType, contentType),
          eq(siteContent.isDeleted, 0),
        ),
      )
      .orderBy(desc(siteContent.contentId));
  }

  private async findOne(id: number) {
    const [record] = await this.databaseService.db
      .select()
      .from(siteContent)
      .where(and(eq(siteContent.contentId, id), eq(siteContent.isDeleted, 0)));

    if (!record) {
      throw new NotFoundException(`Content with id ${id} not found`);
    }

    return record;
  }

  async update(id: number, dto: UpdateSiteContentDto) {
    await this.findOne(id);

    const updates: Partial<typeof siteContent.$inferInsert> = {
      modifiedOn: new Date(),
    };

    if (dto.title !== undefined) {
      updates.title = dto.title;
    }

    if (dto.description !== undefined) {
      updates.description = dto.description;
    }

    if (dto.imageUrl !== undefined) {
      updates.imageUrl = dto.imageUrl || null;
    }

    if (dto.isActive !== undefined) {
      updates.isActive = dto.isActive;
    }

    if (dto.modifiedBy !== undefined) {
      updates.modifiedBy = dto.modifiedBy;
    }

    const [updated] = await this.databaseService.db
      .update(siteContent)
      .set(updates)
      .where(eq(siteContent.contentId, id))
      .returning();

    return updated;
  }

  async remove(id: number) {
    await this.findOne(id);

    const [deleted] = await this.databaseService.db
      .delete(siteContent)
      .where(eq(siteContent.contentId, id))
      .returning();

    return deleted;
  }
}
