INSERT INTO "workflow_action" ("name")
SELECT 'Forward for Approval'
WHERE NOT EXISTS (
  SELECT 1 FROM "workflow_action" WHERE "name" = 'Forward for Approval'
);

INSERT INTO "workflow_action" ("name")
SELECT 'Approved'
WHERE NOT EXISTS (
  SELECT 1 FROM "workflow_action" WHERE "name" = 'Approved'
);

INSERT INTO "workflow_action" ("name")
SELECT 'Rejected'
WHERE NOT EXISTS (
  SELECT 1 FROM "workflow_action" WHERE "name" = 'Rejected'
);

UPDATE "bookings"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Forward for Approval' LIMIT 1
)
WHERE "status" = 0;

UPDATE "bookings"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Approved' LIMIT 1
)
WHERE "status" = 1;

UPDATE "bookings"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Rejected' LIMIT 1
)
WHERE "status" = 2;

UPDATE "bookings"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Rescheduled' LIMIT 1
)
WHERE "status" = 3;

UPDATE "workflow"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Forward for Approval' LIMIT 1
)
WHERE "status" = 0;

UPDATE "workflow"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Approved' LIMIT 1
)
WHERE "status" = 1;

UPDATE "workflow"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Rejected' LIMIT 1
)
WHERE "status" = 2;

UPDATE "workflow"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Rescheduled' LIMIT 1
)
WHERE "status" = 3;
