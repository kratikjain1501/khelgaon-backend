INSERT INTO "role" ("role_name", "is_active", "is_deleted", "created_on", "modified_on")
SELECT 'External User', 1, 0, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM "role"
  WHERE "role_name" = 'External User' AND "is_deleted" = 0
);