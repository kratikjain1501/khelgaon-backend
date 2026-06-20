UPDATE "bookings"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Approved' LIMIT 1
)
WHERE "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Rescheduled' LIMIT 1
);

UPDATE "workflow"
SET "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Approved' LIMIT 1
)
WHERE "status" = (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Rescheduled' LIMIT 1
);
