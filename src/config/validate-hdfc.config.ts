import { Logger } from '@nestjs/common';

/**
 * Validates HDFC SmartGateway env when HDFC_SMARTGATEWAY_ENABLED=true (UAT or prod).
 * Does not call the gateway; only required variables and URL shape.
 */
export function validateHdfcSmartGatewayWhenEnabled(
  env: NodeJS.ProcessEnv = process.env,
  logger: Logger = new Logger('HdfcConfig'),
): void {
  if (env.HDFC_SMARTGATEWAY_ENABLED !== 'true') {
    return;
  }

  const nodeEnv = env.NODE_ENV ?? 'development';
  const isProduction = nodeEnv === 'production';

  const requiredForPayments = [
    'HDFC_SMARTGATEWAY_API_KEY',
    'HDFC_SMARTGATEWAY_MERCHANT_ID',
    'HDFC_SMARTGATEWAY_BASE_URL',
    'HDFC_SMARTGATEWAY_RETURN_URL',
  ];

  const missingCore = requiredForPayments.filter((key) => !env[key]?.trim());

  if (missingCore.length > 0) {
    throw new Error(
      `HDFC_SMARTGATEWAY_ENABLED=true but missing: ${missingCore.join(', ')}`,
    );
  }

  const webhookKeys = ['HDFC_WEBHOOK_USERNAME', 'HDFC_WEBHOOK_PASSWORD'] as const;
  const missingWebhook = webhookKeys.filter((key) => !env[key]?.trim());

  if (missingWebhook.length > 0) {
    const detail = missingWebhook.join(', ');

    if (isProduction) {
      throw new Error(
        `HDFC payment is enabled in production but missing: ${detail}`,
      );
    }

    logger.warn(
      `${detail} not set — API will start; return/confirm still work. Webhooks return 401 until credentials match HDFC dashboard.`,
    );
  }

  if (!env.HDFC_SMARTGATEWAY_RESPONSE_KEY?.trim()) {
    logger.warn(
      'HDFC_SMARTGATEWAY_RESPONSE_KEY is empty — enable signed return in dashboard before UAT sign-off.',
    );
  }

  const returnUrl = env.HDFC_SMARTGATEWAY_RETURN_URL!.trim();

  if (
    !returnUrl.endsWith('/api/payments/hdfc/return') &&
    !returnUrl.endsWith('/api/payments/hdfc/return/')
  ) {
    logger.warn(
      'HDFC_SMARTGATEWAY_RETURN_URL should end with /api/payments/hdfc/return (API host, not SPA).',
    );
  }

  if (isProduction && !returnUrl.startsWith('https://')) {
    throw new Error(
      'HDFC_SMARTGATEWAY_RETURN_URL must use HTTPS in production.',
    );
  }

  if (!isProduction) {
    logger.log(
      'HDFC SmartGateway enabled for UAT/dev. Register return + webhook URLs in HDFC dashboard.',
    );
  }
}