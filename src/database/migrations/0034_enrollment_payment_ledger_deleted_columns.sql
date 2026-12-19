-- Align enrollment_payment_ledger with defaultColumns (deleted_by, deleted_on).
ALTER TABLE "enrollment_payment_ledger"
  ADD COLUMN IF NOT EXISTS "deleted_by" integer,
  ADD COLUMN IF NOT EXISTS "deleted_on" timestamp with time zone;