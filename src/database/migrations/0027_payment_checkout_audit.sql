ALTER TABLE "payment_checkout"
  ADD COLUMN IF NOT EXISTS "gateway_session_json" jsonb,
  ADD COLUMN IF NOT EXISTS "gateway_last_status_json" jsonb,
  ADD COLUMN IF NOT EXISTS "webhook_last_payload_json" jsonb,
  ADD COLUMN IF NOT EXISTS "failure_reason" text;