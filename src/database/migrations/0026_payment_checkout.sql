CREATE TABLE IF NOT EXISTS "payment_checkout" (
  "checkout_id" serial PRIMARY KEY,
  "gateway_order_id" text NOT NULL,
  "context" text NOT NULL,
  "status" text NOT NULL DEFAULT 'open',
  "amount" numeric(10, 2) NOT NULL,
  "mobile_no" text NOT NULL,
  "payload" jsonb NOT NULL,
  "fulfillment_reference_id" integer,
  "expires_at" timestamp with time zone NOT NULL,
  "is_active" integer NOT NULL DEFAULT 1,
  "is_deleted" integer NOT NULL DEFAULT 0,
  "deleted_by" integer,
  "deleted_on" timestamp with time zone,
  "created_by" integer,
  "created_on" timestamp with time zone,
  "modified_by" integer,
  "modified_on" timestamp with time zone
);

CREATE UNIQUE INDEX IF NOT EXISTS "payment_checkout_gateway_order_id_unique"
  ON "payment_checkout" ("gateway_order_id")
  WHERE "gateway_order_id" IS NOT NULL AND "is_deleted" = 0;

CREATE INDEX IF NOT EXISTS "payment_checkout_status_open_idx"
  ON "payment_checkout" ("status", "expires_at")
  WHERE "is_deleted" = 0;