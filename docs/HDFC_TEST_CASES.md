# HDFC SmartGateway UAT — manual test matrix (Khelgaon)

Use **UAT base URL** from HDFC (`HDFC_SMARTGATEWAY_BASE_URL`, e.g. `https://smartgateway.hdfcuat.bank.in`).  
App stack: **NestJS** API + **React** SPA (not Express).

## Before testing

| Check | Where |
|-------|--------|
| **Migrations applied** (`npm run db:migrate:run`, thru `0034_enrollment_payment_ledger_deleted_columns`) | DB — enroll after CHARGED needs `renewal_anchor_payment_date` + ledger `deleted_*` columns |
| `HDFC_SMARTGATEWAY_ENABLED=true` | Backend `.env` |
| Return URL registered | HDFC dashboard → **HTTPS** `https://<API>/api/payments/hdfc/return` |
| Webhook URL | `https://<API>/api/payments/webhook/hdfc` + Basic Auth user/pass |
| **Use signed response** = Yes | HDFC Settings → General |
| Response Key | Matches `HDFC_SMARTGATEWAY_RESPONSE_KEY` (**not** the API key) |

If you see “invalid signature” but payment is **CHARGED** in HDFC portal: check Response Key, enable signed response, or keep `HDFC_SMARTGATEWAY_STRICT_RETURN_SIGNATURE=false` so the app still completes via Order Status API.

## Scenarios (HDFC team + you)

### 1. Successful payment (enrollment)

1. Member portal → Enroll → Pay & Enroll (HDFC).
2. Complete dummy payment on hosted page.
3. **Expected:** Redirect to API return → SPA `/payment/return?orderId=…`.
4. **DB:** `payment_checkout.status=completed`, `payment_transaction.status=Paid`, enrollment `transaction_status=Paid`.
5. **Logs:** Return signature OK (if signed), Order Status `CHARGED`, reconcile once.

### 2. Failed / declined

1. Use test card / flow that yields `JUSPAY_DECLINED` or `AUTHORIZATION_FAILED`.
2. **Expected:** SPA **Failed** (not Success). `payment_checkout` → `failed` or txn `Failed`.
3. **Must not** create duplicate enrollment.

### 3. Pending / abandoned (PENDING_VBV, NEW)

1. Stop on bank page or leave in pending state.
2. **Expected:** SPA **Pending** + “Check status” polling.
3. Run admin `POST /api/payments/hdfc/reconcile-stale` or wait for cron.
4. **Must not** show Pending as Paid.

### 4. User cancel / back button

1. Cancel on gateway.
2. Return to app → Pending or Failed per gateway status after **Order Status API** (not URL `status` alone).

### 5. Webhook before return URL

1. Complete payment; webhook may hit first.
2. **Expected:** Single fulfillment; second reconcile idempotent (no double enrollment).

### 6. Duplicate webhook

1. Replay same `event_id` (if visible in `payment_webhook_event`).
2. **Expected:** `skipped_duplicate`, still HTTP 200.

### 7. Tampered return signature

1. Manually open return URL with changed `status` but old `signature`.
2. **Expected:** Redirect with `paymentError=signature` or 401 on confirm; **no** Paid in DB.

### 8. Tampered amount (gateway vs DB)

1. If Order Status amount ≠ checkout amount while `CHARGED`.
2. **Expected:** Stays **Pending** / error; not fulfilled.

### 9. Wrong `order_id`

1. Call `GET /api/payments/hdfc/confirm?orderId=invalid`.
2. **Expected:** 4xx; no state change.

### 9b. CHARGED with open checkout (fulfillment)

1. Complete HDFC UAT payment for a `KG…` enrollment checkout (`payment_checkout.status` = `open`).
2. Call `GET /api/payments/hdfc/confirm?orderId=<id>&mobileNo=<checkout mobile>`.
3. **Expected:** `paymentStatus` = Paid, `fulfillmentCompleted` = true, `payment_checkout.status` = `completed`, enrollment/booking row exists and `payment_transaction.gateway_order_id` matches.
4. Repeat confirm with the same `orderId` and mobile.
5. **Expected:** Idempotent 200 (no duplicate enrollments).

### 10. Order status poll (owner)

1. Logged-in user `GET /api/payments/hdfc/orders/<orderId>/status` with Bearer/cookie.
2. **Expected:** 200 + `paymentStatus` from reconcile.
3. Another user’s order → **403**.

### 11. Admin sync

1. `POST /api/payments/hdfc/orders/:orderId/sync` as admin.
2. **Expected:** Status matches HDFC portal.

### 12. Refund (if enabled on UAT)

1. Refund from HDFC dashboard or API.
2. **Expected:** Webhook `ORDER_REFUNDED` / status `AUTO_REFUNDED`; txn reflects Refunded; no downgrade from success twice.

## Where to verify

| Artifact | Table / endpoint |
|----------|------------------|
| Checkout | `payment_checkout` |
| Gateway order id | `gateway_order_id` |
| Webhooks | `payment_webhook_event` |
| Transactions | `payment_transaction` |
| API confirm | `GET /api/payments/hdfc/confirm?orderId=&mobileNo=` |
| Return | `ALL /api/payments/hdfc/return` |

## Automated tests (local)

```bash
cd khelgaon-backend
npm run db:migrate:run
npm test -- hdfc-return-signature hdfc-payment-status payment-order-ownership drizzle-error
```

See also `docs/HDFC_INTEGRATION_AUDIT.md` for full exists-vs-missing mapping.