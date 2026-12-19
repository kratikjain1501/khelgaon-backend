# HDFC SmartGateway — go-live checklist (Khelgaon)

## Environment switch UAT → PROD

- [ ] `HDFC_SMARTGATEWAY_BASE_URL` → production host (from HDFC kit; **do not guess** — confirm in merchant kit)
- [ ] `HDFC_SMARTGATEWAY_API_KEY` → production API key (Basic Auth username per docs)
- [ ] `HDFC_SMARTGATEWAY_MERCHANT_ID` → production merchant id
- [ ] `HDFC_SMARTGATEWAY_RESPONSE_KEY` → production response key
- [ ] `HDFC_WEBHOOK_USERNAME` / `HDFC_WEBHOOK_PASSWORD` → production webhook credentials
- [ ] `HDFC_SMARTGATEWAY_ENABLED=true`
- [ ] `HDFC_SMARTGATEWAY_REQUIRE_RETURN_SIGNATURE=true`
- [ ] `HDFC_WEBHOOK_REQUIRE_IP_ALLOWLIST=true` + `HDFC_WEBHOOK_ALLOWED_IPS` (if HDFC provides IPs)
- [ ] `NODE_ENV=production` (triggers strict env validation in `validate-production.config.ts`)

## URLs in HDFC dashboard

| Purpose | URL |
|---------|-----|
| **Return URL** | `https://<API_HOST>/api/payments/hdfc/return` (must accept **GET and POST**) |
| **Webhook** | `https://<API_HOST>/api/payments/webhook/hdfc` |

## Frontend / CORS

- [ ] `FRONTEND_URL` = production SPA origin (comma-separated if multiple)
- [ ] `VITE_API_URL` = production API (build-time)
- [ ] No HDFC secrets in frontend bundle (`VITE_*` must not contain API keys)

## HTTPS & certificate

- [ ] Valid TLS on API and SPA (HDFC requires HTTPS return/webhook in production)
- [ ] `HDFC_SMARTGATEWAY_RETURN_URL` starts with `https://`

## Dashboard settings (HDFC)

- [ ] Response key created
- [ ] **Use signed response** = Yes
- [ ] Payment methods enabled for go-live match UAT sign-off
- [ ] Webhook events enabled (order success/failure/refund per your contract)

## Operations

- [ ] Schedule `POST /api/payments/hdfc/reconcile-stale` (e.g. every 10–15 min) or external cron hitting admin token
- [ ] Log rotation; no full card/CVV in logs (hosted page only)
- [ ] Run `docs/HDFC_TEST_CASES.md` on PROD smoke after cutover (small ₹1 test if allowed)

## Legal / support (merchant site)

- [ ] Refund policy page linked from checkout
- [ ] Privacy policy + contact email/phone on site
- [ ] Support process for failed/pending payments documented for staff

## TODO — confirm with HDFC account manager

- [ ] Production **base URL** exact string
- [ ] Whether **IP allowlist** is mandatory for webhooks in your contract
- [ ] Refund API limits and dashboard vs API refund workflow
- [ ] `payment_page_client_id` for production (default UAT: `hdfcmaster`)