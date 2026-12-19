ALTER TABLE "enrollment"
  ADD COLUMN IF NOT EXISTS "renewal_anchor_payment_date" integer DEFAULT 0 NOT NULL;

COMMENT ON COLUMN "enrollment"."renewal_anchor_payment_date" IS
  'When 1, next renewal period starts on payment date (set by coach/admin activate). Otherwise continuous from day after end_date.';