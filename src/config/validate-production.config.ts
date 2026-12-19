import { Logger } from '@nestjs/common';
import { validateHdfcSmartGatewayWhenEnabled } from './validate-hdfc.config';

const DEV_JWT_SECRET = 'khelgaon-dev-secret-change-in-production';

export function validateEnvironmentAtStartup(
  env: NodeJS.ProcessEnv = process.env,
): void {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const logger = new Logger('ConfigValidation');

  validateHdfcSmartGatewayWhenEnabled(env, logger);

  if (nodeEnv !== 'production') {
    if (env.OTP_PROVIDER === 'fixed') {
      logger.warn(
        'OTP_PROVIDER=fixed is for local development only. Use msg91 in production.',
      );
    }
    return;
  }

  const required: { key: string; value: string | undefined }[] = [
    { key: 'JWT_SECRET', value: env.JWT_SECRET },
    { key: 'DATABASE_URL', value: env.DATABASE_URL },
    { key: 'FRONTEND_URL', value: env.FRONTEND_URL },
  ];

  const missing = required.filter((item) => !item.value?.trim()).map((i) => i.key);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables in production: ${missing.join(', ')}`,
    );
  }

  if (!env.JWT_SECRET || env.JWT_SECRET === DEV_JWT_SECRET) {
    throw new Error(
      'JWT_SECRET must be set to a strong unique value in production.',
    );
  }

  if ((env.OTP_PROVIDER ?? 'fixed') === 'fixed') {
    throw new Error(
      'OTP_PROVIDER must be msg91 in production (fixed OTP is disabled).',
    );
  }

  if (!env.MSG91_AUTH_KEY?.trim() || !env.MSG91_WIDGET_ID?.trim()) {
    throw new Error('MSG91_AUTH_KEY and MSG91_WIDGET_ID are required in production.');
  }

  if (env.HDFC_SMARTGATEWAY_ENABLED === 'true') {
    const hdfcKeys = [
      'HDFC_SMARTGATEWAY_API_KEY',
      'HDFC_SMARTGATEWAY_MERCHANT_ID',
      'HDFC_SMARTGATEWAY_RESPONSE_KEY',
      'HDFC_WEBHOOK_USERNAME',
      'HDFC_WEBHOOK_PASSWORD',
    ];
    const hdfcMissing = hdfcKeys.filter((key) => !env[key]?.trim());
    if (hdfcMissing.length > 0) {
      throw new Error(
        `HDFC payment is enabled but missing: ${hdfcMissing.join(', ')}`,
      );
    }

    if (!env.HDFC_SMARTGATEWAY_RETURN_URL?.trim().startsWith('https://')) {
      throw new Error(
        'HDFC_SMARTGATEWAY_RETURN_URL must use HTTPS in production.',
      );
    }

    if (env.HDFC_SMARTGATEWAY_REQUIRE_RETURN_SIGNATURE !== 'false') {
      if (env.HDFC_SMARTGATEWAY_REQUIRE_RETURN_SIGNATURE !== 'true') {
        logger.warn(
          'Set HDFC_SMARTGATEWAY_REQUIRE_RETURN_SIGNATURE=true in production (signed return_url).',
        );
      }
    }

    if (env.HDFC_WEBHOOK_REQUIRE_IP_ALLOWLIST === 'true') {
      if (!env.HDFC_WEBHOOK_ALLOWED_IPS?.trim()) {
        throw new Error(
          'HDFC_WEBHOOK_ALLOWED_IPS is required when HDFC_WEBHOOK_REQUIRE_IP_ALLOWLIST=true.',
        );
      }
    }
  }

  logger.log('Production environment validation passed.');
}