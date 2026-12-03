CREATE TABLE IF NOT EXISTS "payment_webhook_events" (
  "webhook_event_id" serial PRIMARY KEY,
  "event_id" text NOT NULL,
  "event_name" text NOT NULL,
  "gateway_order_id" text,
  "raw_payload" jsonb NOT NULL,
  "received_at" timestamp with time zone NOT NULL DEFAULT now(),
  "processed_at" timestamp with time zone,
  "processing_status" text NOT NULL DEFAULT 'received',
  "error" text,
  "gateway_date_created" timestamp with time zone
);

CREATE UNIQUE INDEX IF NOT EXISTS "payment_webhook_events_event_id_unique"
  ON "payment_webhook_events" ("event_id");

CREATE INDEX IF NOT EXISTS "payment_webhook_events_order_id_idx"
  ON "payment_webhook_events" ("gateway_order_id")
  WHERE "gateway_order_id" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "payment_webhook_events_status_idx"
  ON "payment_webhook_events" ("processing_status", "received_at");

CREATE TABLE IF NOT EXISTS "payment_gateway_refund" (
  "refund_record_id" serial PRIMARY KEY,
  "gateway_order_id" text NOT NULL,
  "unique_request_id" text NOT NULL,
  "amount" numeric(10, 2),
  "status" text NOT NULL,
  "gateway_ref" text,
  "error_message" text,
  "event_id" text,
  "payload" jsonb,
  "is_active" integer NOT NULL DEFAULT 1,
  "is_deleted" integer NOT NULL DEFAULT 0,
  "created_on" timestamp with time zone,
  "modified_on" timestamp with time zone
);

CREATE UNIQUE INDEX IF NOT EXISTS "payment_gateway_refund_unique_request_id"
  ON "payment_gateway_refund" ("unique_request_id")
  WHERE "is_deleted" = 0;