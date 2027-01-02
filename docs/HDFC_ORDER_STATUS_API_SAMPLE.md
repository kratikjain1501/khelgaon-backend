# HDFC Order Status API — sample for security audit

HDFC asked for **Order status API response**. Khelgaon:

1. Always calls HDFC **Order Status** (`GET /orders/{order_id}` on SmartGateway) during reconcile — never trusts browser URL status alone.
2. Exposes merchant-facing JSON via **`GET /api/payments/hdfc/confirm`** (return flow) and **`GET /api/payments/hdfc/orders/:orderId/status`** (authenticated poll).

Attach a **redacted JSON file** from a **successful UAT** transaction.

---

## How to capture (after one successful UAT payment)

Note the **order number** from the return page (e.g. `KGl7x9abc...`).

### Option A — Confirm API (matches return page verify)

From a machine that can reach UAT API:

```bash
curl -s "https://<API-HOST>/api/payments/hdfc/confirm?orderId=<ORDER_ID>&mobileNo=<10_DIGIT_MOBILE_USED_AT_CHECKOUT>"
```

Save output as `order-status-api-sample.json`.

### Option B — Order status poll (logged-in user)

1. Log in on UAT with the **same mobile** used for payment.
2. Browser DevTools → Network, or curl with session cookie:

```bash
curl -s -b "khelgaon_session=<COOKIE>" \
  "https://<API-HOST>/api/payments/hdfc/orders/<ORDER_ID>/status"
```

---

## Example response shape (illustrative — values will differ)

Redact mobile/email if needed before sending to bank.

```json
{
  "paymentStatus": "Paid",
  "gatewayStatus": "CHARGED",
  "orderId": "KGl7x2f9a8m3k1p0q4r",
  "amount": "500.00",
  "txnId": "hdfc-txn-reference-if-present",
  "amountMismatch": false,
  "context": "enrollment",
  "referenceId": 1,
  "fulfillmentCompleted": true,
  "fulfillmentPending": false
}
```

**Dual inquiry:** The same reconcile path runs on **return URL** (then SPA calls `confirm`) and can be invoked again via **orders/:orderId/status** — both hit HDFC Order Status before updating DB.

---

## Raw HDFC gateway payload (if bank requests)

Gateway JSON is stored on `payment_checkout.gateway_status_payload` after reconcile. Super Admin DB query (UAT only, redact):

```sql
SELECT gateway_order_id, gateway_status, gateway_status_payload, status, amount
FROM payment_checkout
WHERE gateway_order_id = '<ORDER_ID>'
  AND is_deleted = 0;
```

Export `gateway_status_payload` column as additional attachment if Pghelpdesk requires the **raw** bank API body.