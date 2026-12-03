ALTER TABLE "payment_transaction" ADD COLUMN IF NOT EXISTS "gateway_order_id" text;
ALTER TABLE "payment_transaction" ADD COLUMN IF NOT EXISTS "amount" numeric(10, 2);

CREATE UNIQUE INDEX IF NOT EXISTS "payment_transaction_gateway_order_id_unique"
  ON "payment_transaction" ("gateway_order_id")
  WHERE "gateway_order_id" IS NOT NULL;