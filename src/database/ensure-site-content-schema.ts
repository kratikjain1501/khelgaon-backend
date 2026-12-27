import type { Pool } from 'pg';

/** Safe when migration 0037 was not applied yet (e.g. older DB). */
const ADDITIONAL_IMAGE_URLS_COLUMN_SQL = `
ALTER TABLE "site_content"
ADD COLUMN IF NOT EXISTS "additional_image_urls" jsonb NOT NULL DEFAULT '[]'::jsonb;
`;

const SPORTS_ACHIEVEMENT_COLUMNS_SQL = `
ALTER TABLE "site_content" ADD COLUMN IF NOT EXISTS "sports_id" integer;
ALTER TABLE "site_content" ADD COLUMN IF NOT EXISTS "achievement_category" text;
ALTER TABLE "site_content" ADD COLUMN IF NOT EXISTS "achievement_level" text;
ALTER TABLE "site_content" ADD COLUMN IF NOT EXISTS "tournament_name" text;
`;

export async function ensureSiteContentSchema(pool: Pool) {
  await pool.query(ADDITIONAL_IMAGE_URLS_COLUMN_SQL);
  await pool.query(SPORTS_ACHIEVEMENT_COLUMNS_SQL);
}