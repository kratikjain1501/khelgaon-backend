ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "slot_id" integer;
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "period_id" integer;
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "sports_id" integer;
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "transaction_id" integer;
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "transaction_status" text;
ALTER TABLE "enrollment" ADD COLUMN IF NOT EXISTS "remarks" text;

UPDATE "enrollment"
SET
  "sports_id" = (("form_value")::json->>'sportsId')::int,
  "period_id" = (("form_value")::json->>'periodId')::int
WHERE "form_value" IS NOT NULL
  AND ("sports_id" IS NULL OR "period_id" IS NULL);

DO $$ BEGIN
  ALTER TABLE "enrollment"
    ADD CONSTRAINT "enrollment_slot_id_slot_slot_id_fk"
    FOREIGN KEY ("slot_id") REFERENCES "public"."slot"("slot_id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "enrollment"
    ADD CONSTRAINT "enrollment_period_id_fee_period_period_id_fk"
    FOREIGN KEY ("period_id") REFERENCES "public"."fee_period"("period_id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "enrollment"
    ADD CONSTRAINT "enrollment_sports_id_sports_sports_id_fk"
    FOREIGN KEY ("sports_id") REFERENCES "public"."sports"("sports_id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "enrollment"
    ADD CONSTRAINT "enrollment_transaction_id_payment_transaction_transaction_id_fk"
    FOREIGN KEY ("transaction_id") REFERENCES "public"."payment_transaction"("transaction_id")
    ON DELETE no action ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
