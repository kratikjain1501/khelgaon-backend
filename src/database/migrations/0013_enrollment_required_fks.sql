UPDATE "enrollment" AS e
SET "slot_id" = (
  SELECT MIN(s."slot_id")
  FROM "slot" AS s
  WHERE s."sports_id" = e."sports_id"
    AND s."is_deleted" = 0
    AND s."is_active" = 1
)
WHERE e."slot_id" IS NULL
  AND e."sports_id" IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM "slot" AS s
    WHERE s."sports_id" = e."sports_id"
      AND s."is_deleted" = 0
      AND s."is_active" = 1
  );

INSERT INTO "slot" (
  "sports_id",
  "description",
  "is_active",
  "is_deleted",
  "created_on",
  "modified_on"
)
SELECT DISTINCT
  e."sports_id",
  'General',
  1,
  0,
  NOW(),
  NOW()
FROM "enrollment" AS e
WHERE e."slot_id" IS NULL
  AND e."sports_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "slot" AS s
    WHERE s."sports_id" = e."sports_id"
      AND s."is_deleted" = 0
  );

UPDATE "enrollment" AS e
SET "slot_id" = (
  SELECT MIN(s."slot_id")
  FROM "slot" AS s
  WHERE s."sports_id" = e."sports_id"
    AND s."is_deleted" = 0
)
WHERE e."slot_id" IS NULL
  AND e."sports_id" IS NOT NULL;

UPDATE "enrollment" AS e
SET "period_id" = (
  SELECT MIN(fp."period_id")
  FROM "fee_period" AS fp
  WHERE fp."is_deleted" = 0
    AND fp."is_active" = 1
)
WHERE e."period_id" IS NULL;

UPDATE "enrollment" AS e
SET "sports_id" = (
  SELECT MIN(s."sports_id")
  FROM "sports" AS s
  WHERE s."is_deleted" = 0
    AND s."is_active" = 1
)
WHERE e."sports_id" IS NULL;

ALTER TABLE "enrollment" ALTER COLUMN "sports_id" SET NOT NULL;
ALTER TABLE "enrollment" ALTER COLUMN "period_id" SET NOT NULL;
ALTER TABLE "enrollment" ALTER COLUMN "slot_id" SET NOT NULL;
