INSERT INTO "workflow_action" ("name", "code", "is_system")
SELECT 'Cancelled', 'CANCELLED', 1
WHERE NOT EXISTS (
  SELECT 1 FROM "workflow_action"
  WHERE "code" = 'CANCELLED'
);

UPDATE "workflow_action"
SET "code" = 'CANCELLED', "is_system" = 1
WHERE "name" = 'Cancelled' AND "code" IS DISTINCT FROM 'CANCELLED';

UPDATE "workflow_action"
SET "code" = 'REJECTED', "is_system" = 1
WHERE "name" = 'Rejected' AND ("code" IS NULL OR "code" = 'CANCELLED');