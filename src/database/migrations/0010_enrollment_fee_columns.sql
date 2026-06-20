ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "registration_fee" numeric(10, 2);
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "enrollment_fee" numeric(10, 2);
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "total_fee" numeric(10, 2);

UPDATE "enrollment"
SET
  "registration_fee" = NULLIF("form_value"::json->>'registrationFee', '')::numeric(10, 2),
  "enrollment_fee" = NULLIF("form_value"::json->>'enrollmentFee', '')::numeric(10, 2),
  "total_fee" = NULLIF("form_value"::json->>'totalFee', '')::numeric(10, 2)
WHERE "form_value" IS NOT NULL
  AND (
    "registration_fee" IS NULL
    OR "enrollment_fee" IS NULL
    OR "total_fee" IS NULL
  );
