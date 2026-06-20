ALTER TABLE "workflow_action" ADD COLUMN IF NOT EXISTS "code" text;

--> statement-breakpoint

UPDATE "workflow_action" SET "code" = 'CREATED' WHERE "name" = 'Created' AND "code" IS NULL;

--> statement-breakpoint

UPDATE "workflow_action" SET "code" = 'CONFIRMED' WHERE "name" = 'Confirmed' AND "code" IS NULL;

--> statement-breakpoint

UPDATE "workflow_action" SET "code" = 'CANCELLED' WHERE "name" = 'Cancelled' AND "code" IS NULL;

--> statement-breakpoint

UPDATE "workflow_action" SET "code" = 'RESCHEDULED' WHERE "name" = 'Rescheduled' AND "code" IS NULL;

--> statement-breakpoint

UPDATE "workflow_action" SET "code" = 'FORWARD_FOR_APPROVAL' WHERE "name" = 'Forward for Approval' AND "code" IS NULL;

--> statement-breakpoint

UPDATE "workflow_action" SET "code" = 'APPROVED' WHERE "name" = 'Approved' AND "code" IS NULL;

--> statement-breakpoint

UPDATE "workflow_action" SET "code" = 'REJECTED' WHERE "name" = 'Rejected' AND "code" IS NULL;

--> statement-breakpoint

CREATE UNIQUE INDEX IF NOT EXISTS "workflow_action_code_unique" ON "workflow_action" ("code");
