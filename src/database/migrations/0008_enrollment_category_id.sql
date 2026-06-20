ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "category_id" integer;

UPDATE "enrollment"
SET "category_id" = NULLIF("form_value"::json->>'categoryId', '')::int
WHERE "form_value" IS NOT NULL
  AND "category_id" IS NULL
  AND NULLIF("form_value"::json->>'categoryId', '') IS NOT NULL;

DO $$ BEGIN
  ALTER TABLE "enrollment"
    ADD CONSTRAINT "enrollment_category_id_sports_sub_category_category_id_fk"
    FOREIGN KEY ("category_id") REFERENCES "public"."sports_sub_category"("category_id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
