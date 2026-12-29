import type { ConfigService } from '@nestjs/config';

export const PAYMENT_CHECKOUT_IN_PROGRESS_CODE = 'PAYMENT_CHECKOUT_IN_PROGRESS';

export function getPaymentCheckoutTtlMinutes(
  configService: ConfigService,
): number {
  const raw = configService.get<number>('paymentCheckout.ttlMinutes', 15);
  if (!Number.isFinite(raw) || raw < 1) {
    return 15;
  }

  return Math.min(Math.floor(raw), 24 * 60);
}

export function buildPaymentCheckoutExpiresAt(configService: ConfigService): Date {
  const minutes = getPaymentCheckoutTtlMinutes(configService);
  return new Date(Date.now() + minutes * 60 * 1000);
}

export function paymentCheckoutJwtExpiresIn(
  configService: ConfigService,
): `${number}m` {
  const minutes = getPaymentCheckoutTtlMinutes(configService);
  return `${minutes}m`;
}