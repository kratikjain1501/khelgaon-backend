ALTER TABLE "site_content" ADD COLUMN IF NOT EXISTS "sports_id" integer;
ALTER TABLE "site_content" ADD COLUMN IF NOT EXISTS "achievement_category" text;
ALTER TABLE "site_content" ADD COLUMN IF NOT EXISTS "achievement_level" text;
ALTER TABLE "site_content" ADD COLUMN IF NOT EXISTS "tournament_name" text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'site_content_sports_id_fkey'
  ) THEN
    ALTER TABLE "site_content"
      ADD CONSTRAINT "site_content_sports_id_fkey"
      FOREIGN KEY ("sports_id") REFERENCES "sports"("sports_id")
      ON DELETE SET NULL ON UPDATE NO ACTION;
  END IF;
END $$;