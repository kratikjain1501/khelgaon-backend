# HDFC security audit — screenshot capture guide

Capture on **UAT** with the **browser address bar visible** in every shot. Use **1920×1080** or full-screen window. Save as PNG.

**Recommended flow:** **Enrollment** (public Pay & Enroll) — same payment stack as booking.

---

## Shot list (successful payment)

| Step | What to capture | URL should show (example) |
|------|-----------------|---------------------------|
| 1 | Home page | `https://uat.khelgaonudaipur.in/` |
| 2 | Sports / Enroll entry | `https://uat.khelgaonudaipur.in/enroll` (or navigation from home) |
| 3 | Enrollment form — student/sport/slot/fee selected, before pay | Same host, enroll step |
| 4 | OTP verified / ready for Pay & Enroll | Enroll page, fee summary visible |
| 5 | Click **Pay & Enroll** — redirect to **HDFC hosted payment page** | `smartgateway.hdfcuat.bank.in` or kit URL — **order id + amount visible on bank page** |
| 6 | Complete test payment on HDFC (test card per bank kit) | Bank success/redirect |
| 7 | Browser lands on **API return** briefly (optional) | `https://<api-host>/api/payments/hdfc/return?...` |
| 8 | **Final success page (mandatory)** | `https://uat.khelgaonudaipur.in/payment/return/<ORDER_ID>` |

### Shot 8 must show (HDFC requirement)

On the green **Payment receipt** block:

- **Success message** (e.g. “Payment successful. Enrollment #…”)
- **Order number** (same as HDFC page, e.g. `KG…`)
- **Amount** (₹ with two decimals — matches HDFC)

Also visible in browser: **full website URL** on UAT domain.

Optional: click **Print receipt** and screenshot print preview.

---

## Alternative flow (slot booking)

If bank asks for booking:

1. `https://<UAT>/slot-availability` → submit booking  
2. Admin approves (admin login)  
3. `My Bookings` → **Pay** → HDFC → return page  

Same return URL pattern: `/payment/return/<ORDER_ID>`.

---

## Failed payment (optional attachment)

One screenshot of **failed** return state (declined card) — shows we do **not** show success when gateway fails.

---

## Packaging for email

```
hdfc-audit-screenshots-uat/
  01-home.png
  02-enroll-start.png
  ...
  08-payment-success-return.png
  order-status-api-sample.json
```

Zip and attach to reply (see `HDFC_SECURITY_AUDIT_MERCHANT_REPLY.md`).