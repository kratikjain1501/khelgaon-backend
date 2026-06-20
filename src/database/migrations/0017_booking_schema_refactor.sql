ALTER TABLE "booking_sport" DROP COLUMN IF EXISTS "capacity";
ALTER TABLE "booking_sport" DROP COLUMN IF EXISTS "registration_fee";

ALTER TABLE "booking_fees" DROP CONSTRAINT IF EXISTS "booking_fees_period_id_fee_period_period_id_fk";
ALTER TABLE "booking_fees" DROP COLUMN IF EXISTS "period_id";

ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_period_id_fee_period_period_id_fk";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "period_id";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "registration_fee";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "enrollment_fee";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "start_date";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "end_date";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "registration_date";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "is_active";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "is_deleted";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "deleted_by";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "deleted_on";

ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "booking_date" date;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "status" integer DEFAULT 0 NOT NULL;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "rescheduled_date" date;
ALTER TABLE "bookings" ADD COLUMN IF NOT EXISTS "rescheduled_slot_id" integer;

UPDATE "bookings"
SET "booking_date" = COALESCE("booking_date", CURRENT_DATE),
    "status" = COALESCE("status", 0)
WHERE "booking_date" IS NULL OR "status" IS NULL;

ALTER TABLE "bookings" ALTER COLUMN "booking_date" SET NOT NULL;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_rescheduled_slot_id_booking_slots_slot_id_fk"
  FOREIGN KEY ("rescheduled_slot_id") REFERENCES "booking_slots"("slot_id")
  ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE TABLE IF NOT EXISTS "workflow_action" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL
);

CREATE TABLE IF NOT EXISTS "workflow" (
  "id" serial PRIMARY KEY NOT NULL,
  "booking_id" integer NOT NULL,
  "status" integer NOT NULL,
  "user_id" integer NOT NULL,
  "sports_id" integer NOT NULL,
  "created_on" timestamp with time zone
);

ALTER TABLE "workflow"
  ADD CONSTRAINT "workflow_booking_id_bookings_booking_id_fk"
  FOREIGN KEY ("booking_id") REFERENCES "bookings"("booking_id")
  ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "workflow"
  ADD CONSTRAINT "workflow_user_id_user_user_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "user"("user_id")
  ON DELETE NO ACTION ON UPDATE NO ACTION;

ALTER TABLE "workflow"
  ADD CONSTRAINT "workflow_sports_id_booking_sport_sports_id_fk"
  FOREIGN KEY ("sports_id") REFERENCES "booking_sport"("sports_id")
  ON DELETE NO ACTION ON UPDATE NO ACTION;

INSERT INTO "workflow_action" ("name")
SELECT 'Created' WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Created');

INSERT INTO "workflow_action" ("name")
SELECT 'Confirmed' WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Confirmed');

INSERT INTO "workflow_action" ("name")
SELECT 'Cancelled' WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Cancelled');

INSERT INTO "workflow_action" ("name")
SELECT 'Rescheduled' WHERE NOT EXISTS (SELECT 1 FROM "workflow_action" WHERE "name" = 'Rescheduled');
