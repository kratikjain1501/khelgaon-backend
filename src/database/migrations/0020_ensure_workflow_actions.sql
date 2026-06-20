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
