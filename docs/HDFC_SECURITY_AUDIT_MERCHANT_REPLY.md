# HDFC SmartGateway — Security audit reply pack (Khelgaon)

**Merchant:** MAHARANA PRATAP KHELGAON SOCIETY UDAIPUR (WEB)  
**Account ID:** SG6182  
**Type:** SG (SmartGateway)

Use this document to **reply to Pghelpdesk** and to **capture screenshots + Order Status API evidence** on **UAT** before production credentials.

---

## 1. Email reply template (copy, fill `[BRACKETS]`, attach screenshots + JSON)

**Subject:** Re: Security audit — SG6182 — MAHARANA PRATAP KHELGAON SOCIETY UDAIPUR (WEB) — UAT details & confirmations

Dear HDFC Team,

Thank you for the security audit requirements. Please find our confirmations and UAT details below.

### Merchant details

| Field | Value |
|-------|--------|
| MERCHANT NAME | MAHARANA PRATAP KHELGAON SOCIETY UDAIPUR (WEB) |
| Account Id | SG6182 |
| TYPE | SG |
| WEBSITE URL (UAT) | `https://[YOUR-UAT-DOMAIN]` (e.g. `https://uat.khelgaonudaipur.in`) |
| Website publicly accessible | **Yes** (HTTPS) |
| RESPONSE URL | `https://[YOUR-API-HOST]/api/payments/hdfc/return` (GET + POST) |
| Webhook URL (if required) | `https://[YOUR-API-HOST]/api/payments/webhook/hdfc` |
| Programming language | Backend: **Node.js (NestJS)** / Frontend: **React (Vite)** |
| Plugin | **N/A** (direct SmartGateway Session API integration) |
| Transaction flow verified (merchant) | **Yes** (on UAT) |
| Transactions stored in DB (incl. failed) | **Yes** |
| Developer contact | `[NAME]`, `[MOBILE]`, `[EMAIL]` |

### Login for audit (UAT)

| Role | How to access |
|------|----------------|
| Public enroll / pay | `https://[UAT]/enroll` — mobile OTP (MSG91 UAT / test mobile as configured) |
| Admin | `https://[UAT]/admin/login` — username: `[AUDIT_ADMIN_USER]` / password: `[AUDIT_ADMIN_PASSWORD]` |

We will keep these credentials active until audit completion.

### Pre-audit confirmations (your 8 points)

| # | Statement | Confirmation |
|---|-----------|--------------|
| 1 | Database stores transaction details/status | **YES** — `payment_transaction`, `payment_checkout`, `payment_webhook_event` |
| 2 | Customer confirmation based on database status (after server verify) | **YES** — fulfillment only after Order Status API `CHARGED` + amount match |
| 3 | Multiple test amounts/options prepared on UAT | **YES** — enrollment fee periods / booking fees on UAT; low test amounts as configured |
| 4 | Login credentials until audit complete | **YES** |
| 5 | Do not clear DB until audit complete | **YES** — we will not wipe UAT DB during audit |
| 6 | UAT identical to production setup | **YES** — same codebase; UAT uses HDFC UAT gateway keys and separate DB (standard) |
| 7 | Dual inquiry — Status API mandatory | **YES** — return URL + `GET /api/payments/hdfc/confirm` always calls HDFC Order Status API |
| 8 | Audit checklist implemented | **YES** — see table below |

**Note (DO NOT HONOR):** We understand audit uses test credentials only. We do **not** manually honor orders outside the automated payment reconcile flow.

### Integration checklist (Sr No 1–7)

| Sr | Key point | Status | Brief implementation |
|----|-----------|--------|----------------------|
| 1 | Unique order ID (<21 chars, alphanumeric, non-sequential) | **Yes** | `buildCheckoutGatewayOrderId()` — enroll/booking checkout; stored in `payment_checkout.gateway_order_id` (unique) |
| 2 | Request tampering — amount from DB | **Yes** | Session amount from server checkout row before HDFC `/session` |
| 3 | Response tampering — HMAC + order match | **Yes** | `hdfc-return-signature.util.ts`; prod/UAT signed response; confirm uses Order Status API |
| 4 | URL redirection validation | **Yes** | API return → verified redirect to SPA `/payment/return/{orderId}` |
| 5 | Duplicate entry validation | **Yes** | Active checkout lock (409); idempotent reconcile |
| 6 | Receipt generation | **Yes** | Payment success page shows **Order number, Amount, Success message** + Print receipt (browser) |
| 7 | Valid SSL on UAT | **Yes** | HTTPS on `[UAT-DOMAIN]` and API host |

### HDFC merchant notes

| Note | Compliance |
|------|------------|
| Unique customer id per customer | **Yes** — `cust{mobileNo}` (`x-customerid` / `customer_id`) |
| Do not use UDF2 | **Yes** — we only send **udf1** (context reference) |
| Return page order + amount match gateway | **Yes** — amount from server confirm (Order Status), same order id as gateway |
| Return page real-time Order, Amount, Success | **Yes** — see screenshot flow |

### Attachments

1. **Screenshots** — per `docs/HDFC_SCREENSHOT_CAPTURE_GUIDE.md` (ZIP).
2. **Order Status API sample** — `order-status-api-sample-[ORDER_ID].json` from `docs/HDFC_ORDER_STATUS_API_SAMPLE.md`.

Regards,  
`[NAME]`  
`[DESIGNATION]`  
MAHARANA PRATAP KHELGAON SOCIETY UDAIPUR

---

## 2. Technical references (for your team)

- Integration map: `docs/HDFC_INTEGRATION_AUDIT.md`
- UAT test matrix: `docs/HDFC_TEST_CASES.md`
- Go-live: `docs/HDFC_GO_LIVE_CHECKLIST.md`
- Screenshot steps: `docs/HDFC_SCREENSHOT_CAPTURE_GUIDE.md`
- Order Status JSON: `docs/HDFC_ORDER_STATUS_API_SAMPLE.md`

---

## 3. UAT environment checklist (before screenshots)

- [ ] `HDFC_SMARTGATEWAY_ENABLED=true` on UAT API `.env`
- [ ] HDFC UAT keys + `HDFC_SMARTGATEWAY_RETURN_URL=https://<API>/api/payments/hdfc/return`
- [ ] HDFC dashboard: return URL, webhook, **Use signed response = Yes**, response key matches `.env`
- [ ] Frontend built with same-origin `/api` or `VITE_API_URL=https://<UAT>/api`
- [ ] `npm run db:migrate:run` then `npm run db:seed` on UAT DB (system roles via seed)
- [ ] Sports/fees/slots seeded for a **small test enrollment amount**
- [ ] One successful UAT payment completed end-to-end before capturing screenshots