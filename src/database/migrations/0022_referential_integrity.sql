-- Re-seed required workflow actions (idempotent)
INSERT INTO "workflow_action" ("name")
SELECT 'Created'
WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Created');

INSERT INTO "workflow_action" ("name")
SELECT 'Confirmed'
WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Confirmed');

INSERT INTO "workflow_action" ("name")
SELECT 'Cancelled'
WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Cancelled');

INSERT INTO "workflow_action" ("name")
SELECT 'Rescheduled'
WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Rescheduled');

INSERT INTO "workflow_action" ("name")
SELECT 'Forward for Approval'
WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Forward for Approval');

INSERT INTO "workflow_action" ("name")
SELECT 'Approved'
WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Approved');

INSERT INTO "workflow_action" ("name")
SELECT 'Rejected'
WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Rejected');

--> statement-breakpoint

ALTER TABLE "workflow_action" ADD COLUMN IF NOT EXISTS "is_system" integer DEFAULT 0 NOT NULL;

--> statement-breakpoint

UPDATE "workflow_action"
SET "is_system" = 1
WHERE "name" IN (
  'Created',
  'Confirmed',
  'Cancelled',
  'Rescheduled',
  'Forward for Approval',
  'Approved',
  'Rejected'
);

--> statement-breakpoint

-- Repair orphaned booking/workflow status values (e.g. after a workflow action was deleted)
UPDATE "bookings" AS b
SET "status" = approved_action."id"
FROM (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Approved' LIMIT 1
) AS approved_action
WHERE NOT EXISTS (
  SELECT 1 FROM "workflow_action" AS wa WHERE wa."id" = b."status"
);

--> statement-breakpoint

UPDATE "workflow" AS w
SET "status" = approved_action."id"
FROM (
  SELECT "id" FROM "workflow_action" WHERE "name" = 'Approved' LIMIT 1
) AS approved_action
WHERE NOT EXISTS (
  SELECT 1 FROM "workflow_action" AS wa WHERE wa."id" = w."status"
);

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "bookings_status_idx" ON "bookings" ("status");

--> statement-breakpoint

CREATE INDEX IF NOT EXISTS "workflow_status_idx" ON "workflow" ("status");

--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookings_status_workflow_action_id_fk'
  ) THEN
    ALTER TABLE "bookings"
      ADD CONSTRAINT "bookings_status_workflow_action_id_fk"
      FOREIGN KEY ("status") REFERENCES "workflow_action"("id")
      ON DELETE RESTRICT ON UPDATE NO ACTION;
  END IF;
END $$;

--> statement-breakpoint

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'workflow_status_workflow_action_id_fk'
  ) THEN
    ALTER TABLE "workflow"
      ADD CONSTRAINT "workflow_status_workflow_action_id_fk"
      FOREIGN KEY ("status") REFERENCES "workflow_action"("id")
      ON DELETE RESTRICT ON UPDATE NO ACTION;
  END IF;
END $$;
