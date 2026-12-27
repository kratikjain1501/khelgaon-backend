ALTER TABLE "booking_slots"
  ADD COLUMN IF NOT EXISTS "amount" numeric(10, 2) NOT NULL DEFAULT 0;