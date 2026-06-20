ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "registration_fee" numeric(10, 2);
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "enrollment_fee" numeric(10, 2);
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "total_fee" numeric(10, 2);

UPDATE "enrollment"
SET
  "sports_id" = COALESCE(
    "sports_id",
    NULLIF("form_value"::json->>'sportsId', '')::int
  ),
  "period_id" = COALESCE(
    "period_id",
    NULLIF("form_value"::json->>'periodId', '')::int
  ),
  "category_id" = COALESCE(
    "category_id",
    NULLIF("form_value"::json->>'categoryId', '')::int
  ),
  "slot_id" = COALESCE(
    "slot_id",
    NULLIF("form_value"::json->>'slotId', '')::int
  ),
  "registration_fee" = COALESCE(
    "registration_fee",
    NULLIF("form_value"::json->>'registrationFee', '')::numeric(10, 2)
  ),
  "enrollment_fee" = COALESCE(
    "enrollment_fee",
    NULLIF("form_value"::json->>'enrollmentFee', '')::numeric(10, 2)
  ),
  "total_fee" = COALESCE(
    "total_fee",
    NULLIF("form_value"::json->>'totalFee', '')::numeric(10, 2)
  )
WHERE "form_value" IS NOT NULL;

ALTER TABLE "enrollment" DROP COLUMN IF EXISTS "form_value";
