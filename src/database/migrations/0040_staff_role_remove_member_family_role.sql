-- Add Staff role (same portal access model as External User; assigned by Super Admin)
INSERT INTO "role" ("role_name", "is_active", "is_deleted", "created_on", "modified_on")
SELECT 'Staff', 1, 0, NOW(), NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM "role"
  WHERE "role_name" = 'Staff' AND "is_deleted" = 0
);

-- Retire Member Family Member role (family is tracked on family_member, not as a user role)
UPDATE "user_role" ur
SET
  "role_id" = (SELECT r."role_id" FROM "role" r WHERE r."role_name" = 'Student' AND r."is_deleted" = 0 LIMIT 1),
  "modified_on" = NOW()
WHERE ur."role_id" = (
  SELECT r."role_id" FROM "role" r WHERE r."role_name" = 'Member Family Member' AND r."is_deleted" = 0 LIMIT 1
)
AND ur."is_deleted" = 0
AND EXISTS (SELECT 1 FROM "role" r WHERE r."role_name" = 'Student' AND r."is_deleted" = 0);

UPDATE "user" u
SET
  "role_id" = (SELECT r."role_id" FROM "role" r WHERE r."role_name" = 'Student' AND r."is_deleted" = 0 LIMIT 1),
  "modified_on" = NOW()
WHERE u."role_id" = (
  SELECT r."role_id" FROM "role" r WHERE r."role_name" = 'Member Family Member' AND r."is_deleted" = 0 LIMIT 1
)
AND u."is_deleted" = 0
AND EXISTS (SELECT 1 FROM "role" r WHERE r."role_name" = 'Student' AND r."is_deleted" = 0);

UPDATE "role"
SET "is_active" = 0, "is_deleted" = 1, "modified_on" = NOW()
WHERE "role_name" = 'Member Family Member' AND "is_deleted" = 0;