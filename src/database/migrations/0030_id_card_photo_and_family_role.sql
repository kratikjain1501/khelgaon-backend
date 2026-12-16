ALTER TABLE "user_detail"
  ADD COLUMN IF NOT EXISTS "photo_url" text;

INSERT INTO "role" ("role_name", "is_active", "is_deleted", "created_on", "modified_on")
SELECT 'Member Family Member', 1, 0, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM "role"
  WHERE "role_name" = 'Member Family Member' AND "is_deleted" = 0
);