export function normalizeOrderMobile(
  mobile: string | undefined | null,
): string | null {
  const trimmed = mobile?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export type OrderMobileOwnership = {
  checkoutMobile?: string | null;
  linkedRecordMobile?: string | null;
};

/**
 * Optional client mobile (return URL / confirm) must match a server-side owner:
 * payment_checkout.mobile_no and/or enrollment|booking mobile linked to the transaction.
 */
export function validateProvidedMobileMatchesOrderOwnership(
  providedMobile: string | undefined,
  ownership: OrderMobileOwnership,
): { valid: true } | { valid: false; message: string } {
  const client = normalizeOrderMobile(providedMobile);

  if (!client) {
    return { valid: true };
  }

  const authoritative = [
    normalizeOrderMobile(ownership.checkoutMobile),
    normalizeOrderMobile(ownership.linkedRecordMobile),
  ].filter((value): value is string => value != null);

  if (authoritative.length === 0) {
    return { valid: true };
  }

  if (authoritative.includes(client)) {
    return { valid: true };
  }

  return {
    valid: false,
    message: 'Mobile number does not match the payment record',
  };
}

/** Checkout rows that still need gateway reconciliation and/or fulfillment. */
export function isOpenPaymentCheckoutStatus(status: string): boolean {
  return status === 'open' || status === 'initiated';
}