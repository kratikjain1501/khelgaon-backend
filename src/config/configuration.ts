export default () => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  database: {
    url: process.env.DATABASE_URL,
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? 'khelgaon-dev-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  },
  otp: {
    provider: process.env.OTP_PROVIDER ?? 'fixed',
    fixedCode: process.env.OTP_FIXED_CODE ?? '123456',
    expirySeconds: parseInt(process.env.OTP_EXPIRY_SECONDS ?? '300', 10),
    verificationTokenExpiresIn:
      process.env.OTP_VERIFICATION_TOKEN_EXPIRES_IN ?? '15m',
    maxAttempts: parseInt(process.env.OTP_MAX_ATTEMPTS ?? '5', 10),
    resendCooldownSeconds: parseInt(
      process.env.OTP_RESEND_COOLDOWN_SECONDS ?? '30',
      10,
    ),
  },
});
