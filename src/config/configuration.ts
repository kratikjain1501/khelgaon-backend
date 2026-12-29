export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  /** Absolute URL or site-relative path (e.g. /images/default-avatar.svg) */
  defaultProfilePhotoUrl:
    process.env.DEFAULT_PROFILE_PHOTO_URL?.trim() || '/images/default-avatar.svg',
  cloudinary: {
    url: process.env.CLOUDINARY_URL?.trim() || '',
  },
  database: {
    url: process.env.DATABASE_URL,
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'khelgaon-dev-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '24h',
  },
  auth: {
    cookieSecure: process.env.AUTH_COOKIE_SECURE === 'true',
    stripAccessTokenFromBody:
      process.env.AUTH_STRIP_TOKEN_FROM_JSON !== 'false',
  },
  otp: {
    provider: process.env.OTP_PROVIDER ?? 'fixed',
    fixedCode: process.env.OTP_FIXED_CODE ?? '1234',
    expirySeconds: parseInt(process.env.OTP_EXPIRY_SECONDS ?? '300', 10),
    verificationTokenExpiresIn:
      process.env.OTP_VERIFICATION_TOKEN_EXPIRES_IN ?? '15m',
    maxAttempts: parseInt(process.env.OTP_MAX_ATTEMPTS ?? '5', 10),
    resendCooldownSeconds: parseInt(
      process.env.OTP_RESEND_COOLDOWN_SECONDS ?? '30',
      10,
    ),
    dailySendCapPerMobile: parseInt(process.env.OTP_DAILY_SEND_CAP_MOBILE ?? '20', 10),
    dailySendCapPerIp: parseInt(process.env.OTP_DAILY_SEND_CAP_IP ?? '60', 10),
    msg91: {
      authKey: process.env.MSG91_AUTH_KEY,
      widgetId: process.env.MSG91_WIDGET_ID,
      fetchTimeoutMs: parseInt(
        process.env.MSG91_FETCH_TIMEOUT_MS ?? '30000',
        10,
      ),
      preferIpv4: process.env.MSG91_PREFER_IPV4 !== 'false',
    },
  },
  hdfcSmartGateway: {
    enabled: process.env.HDFC_SMARTGATEWAY_ENABLED === 'true',
    apiKey: process.env.HDFC_SMARTGATEWAY_API_KEY,
    merchantId: process.env.HDFC_SMARTGATEWAY_MERCHANT_ID,
    paymentPageClientId:
      process.env.HDFC_SMARTGATEWAY_PAYMENT_PAGE_CLIENT_ID ?? 'hdfcmaster',
    baseUrl:
      process.env.HDFC_SMARTGATEWAY_BASE_URL ??
      'https://smartgateway.hdfcuat.bank.in',
    resellerId:
      process.env.HDFC_SMARTGATEWAY_RESELLER_ID ?? 'hdfc_reseller',
    responseKey: process.env.HDFC_SMARTGATEWAY_RESPONSE_KEY,
    returnUrl:
      process.env.HDFC_SMARTGATEWAY_RETURN_URL ??
      `http://localhost:${process.env.PORT ?? '3000'}/api/payments/hdfc/return`,
    requireWebhookSignature:
      process.env.HDFC_SMARTGATEWAY_REQUIRE_WEBHOOK_SIGNATURE === 'true',
    webhookUsername: process.env.HDFC_WEBHOOK_USERNAME,
    webhookPassword: process.env.HDFC_WEBHOOK_PASSWORD,
    webhookAllowedIps: process.env.HDFC_WEBHOOK_ALLOWED_IPS ?? '',
    webhookRequireIpAllowlist:
      process.env.HDFC_WEBHOOK_REQUIRE_IP_ALLOWLIST === 'true',
    webhookReconcileStaleMinutes: parseInt(
      process.env.HDFC_WEBHOOK_RECONCILE_STALE_MINUTES ?? '15',
      10,
    ),
    fetchTimeoutMs: parseInt(
      process.env.HDFC_SMARTGATEWAY_FETCH_TIMEOUT_MS ?? '30000',
      10,
    ),
    sessionExpiryInMins: parseInt(
      process.env.PAYMENT_CHECKOUT_TTL_MINUTES ?? '15',
      10,
    ),
  },
  paymentCheckout: {
    ttlMinutes: parseInt(process.env.PAYMENT_CHECKOUT_TTL_MINUTES ?? '15', 10),
  },
});
