import { integer, jsonb, pgTable, serial, text } from 'drizzle-orm/pg-core';
import type { SiteContentType } from '../../common/constants/site-content.constants';
import { defaultColumns } from './default-columns';
import { sports } from './sports.schema';

export const siteContent = pgTable('site_content', {
  contentId: serial('content_id').primaryKey(),
  contentType: text('content_type').$type<SiteContentType>().notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  imageUrl: text('image_url'),
  sportsId: integer('sports_id').references(() => sports.sportsId, {
    onDelete: 'set null',
  }),
  achievementCategory: text('achievement_category'),
  achievementLevel: text('achievement_level'),
  tournamentName: text('tournament_name'),
  additionalImageUrls: jsonb('additional_image_urls')
    .$type<string[]>()
    .notNull()
    .default([]),
  ...defaultColumns,
});
