# HDFC SmartGateway — integration audit (Khelgaon)

**Stack:** NestJS API + Drizzle/PostgreSQL + React (Vite).  
**Official docs:** https://smartgateway.hdfcbank.com/docs (Session API `/session`, Order Status `/orders/{order_id}`, webhooks, return HMAC).

This maps your **payments engineer checklist** to what exists in this repo vs gaps/TODOs.

**HDFC bank security audit (Pghelpdesk):** use **`docs/HDFC_SECURITY_AUDIT_MERCHANT_REPLY.md`** (email template + YES/NO), **`docs/HDFC_SCREENSHOT_CAPTURE_GUIDE.md`**, and **`docs/HDFC_ORDER_STATUS_API_SAMPLE.md`**.

## Spec mapping

| Requirement | Status | Implementation |
|-------------|--------|----------------|
| Env config, no secrets in frontend | **Done** | `src/config/configuration.ts`, `.env.example`, `validate-hdfc.config.ts`, `validate-production.config.ts` |
| Server order before gateway session | **Done** | `payment_checkout` + `payment_transaction` (not a separate `orders` table — same role: `gateway_order_id` UNIQUE, amount, status) |
| Session API, amount from DB | **Done** | `hdfc-smartgateway.client.ts` → `POST /session`; enroll/booking in `enrollment.service.ts`, `bookings.service.ts` |
| Return URL HMAC + Order Status | **Done** | `hdfc-return-signature.util.ts`, `payments.service.ts` `handleHdfcBrowserReturn`, `reconcileGatewayOrder` |
| Never trust URL status alone | **Done** | Always `getOrderStatus` before fulfill |
| Status mapping CHARGED / pending / failed | **Done** | `hdfc-payment-status.util.ts` + tests |
| No SUCCESS downgrade | **Done** | `shouldApplyBusinessStatusTransition` |
| Webhooks Basic Auth + idempotency | **Done** | `hdfc-gateway-webhook.service.ts`, `payment_webhook_event` table |
| Stale pending reconcile | **Done** | `reconcileStaleOpenCheckouts`, `POST /api/payments/hdfc/reconcile-stale` (admin) |
| Poll own order | **Done** | `GET /api/payments/hdfc/orders/:orderId/status` (JWT + ownership) |
| Public confirm after return | **Done** | `GET /api/payments/hdfc/confirm` (throttled) |
| Refunds | **Partial** | Webhook refund events + `createRefund` client; admin flow TODO |
| Frontend redirect + pending UI | **Done** | `start-hdfc-checkout.ts`, `payment-return-page.tsx` |
| Rate limits | **Done** | `@Throttle` on confirm/status; `@SkipThrottle` return/webhook |
| Separate generic `orders` + `payment_events` tables | **N/A by design** | Use `payment_checkout`, `payment_transaction`, `payment_webhook_event`, `payment_gateway_refund` |

## Key files

| Area | Files |
|------|--------|
| Gateway HTTP | `hdfc-smartgateway.client.ts` |
| Reconcile / return | `payments.service.ts`, `payments.controller.ts` |
| Ownership / mobile | `payment-order-ownership.util.ts` |
| Checkout state | `payment-checkout.service.ts` |
| Fulfillment | `enrollment.service.ts` `fulfillEnrollmentFromCheckout`, `bookings.service.ts` |
| Webhooks | `hdfc-gateway-webhook.service.ts` |
| Manual UAT | `docs/HDFC_TEST_CASES.md` |
| Go-live | `docs/HDFC_GO_LIVE_CHECKLIST.md` |

## Before HDFC UAT tomorrow

1. `npm run db:migrate:run` (includes **0033** `renewal_anchor_payment_date` — required for enrollment insert after CHARGED).
2. `HDFC_SMARTGATEWAY_ENABLED=true` + all keys in `.env`.
3. Dashboard: return URL, webhook URL, signed response, response key.
4. Backend restart; one full enroll → CHARGED → confirm/return test.

## TODO — confirm with HDFC / docs

- [ ] Production **base URL** exact host (do not guess; kit from AM).
- [ ] Whether webhook **IP allowlist** is mandatory for your merchant contract.
- [ ] Full list of webhook **event names** you must enable for order + refund.
- [ ] `payment_page_client_id` for production (UAT often `hdfcmaster`).
- [ ] JWT-encrypted API variant vs Basic Auth — this integration uses **Basic Auth** (`Authorization: Basic base64(apiKey)`), `x-merchantid`, `x-customerid`, `x-resellerid` per kit.

## Automated tests

```bash
cd khelgaon-backend
npm test -- hdfc-return-signature hdfc-payment-status payment-order-ownership drizzle-error
```

Full Supertest matrix against live DB is not in CI; extend `test/` when you add a dedicated payments e2e module.