export const HDFC_CHARGED_STATUS = 'CHARGED';
export const HDFC_AUTO_REFUNDED_STATUS = 'AUTO_REFUNDED';

const HDFC_FAILED_STATUSES = new Set([
  'AUTHORIZATION_FAILED',
  'AUTHENTICATION_FAILED',
  'JUSPAY_DECLINED',
  'DECLINED',
  'DECLINE',
  'FAILED',
  'PAYMENT_DECLINED',
  'PAYMENT_FAILED',
  'CAPTURE_FAILED',
  'VOIDED',
]);

const HDFC_USER_CANCELLED_STATUSES = new Set([
  'AUTHENTICATION_FAILED',
  'JUSPAY_DECLINED',
  'DECLINED',
  'PAYMENT_DECLINED',
]);

export type HdfcStoredPaymentStatus =
  | 'Pending'
  | 'Paid'
  | 'Failed'
  | 'Refunded'
  | 'PartiallyRefunded';

export type HdfcUiPaymentStatus = HdfcStoredPaymentStatus | 'Refunded';

export function normalizeHdfcOrderStatus(
  orderStatus: string | undefined | null,
): string | null {
  if (!orderStatus?.trim()) {
    return null;
  }

  return orderStatus.trim().toUpperCase();
}

/** DB / enrollment transaction_status — AUTO_REFUNDED stored as Failed with gateway status preserved in JSON. */
export function mapHdfcOrderStatusToPaymentStatus(
  orderStatus: string | undefined | null,
): HdfcStoredPaymentStatus {
  const normalized = normalizeHdfcOrderStatus(orderStatus);

  if (!normalized) {
    return 'Pending';
  }

  if (normalized === HDFC_CHARGED_STATUS) {
    return 'Paid';
  }

  if (normalized === HDFC_AUTO_REFUNDED_STATUS) {
    return 'Refunded';
  }

  if (HDFC_FAILED_STATUSES.has(normalized)) {
    return 'Failed';
  }

  return 'Pending';
}

/** API / UI mapping — exposes refund and preserves unknowns as Pending. */
export function mapHdfcOrderStatusToUiPaymentStatus(
  orderStatus: string | undefined | null,
): HdfcUiPaymentStatus {
  const normalized = normalizeHdfcOrderStatus(orderStatus);

  if (!normalized) {
    return 'Pending';
  }

  if (normalized === HDFC_CHARGED_STATUS) {
    return 'Paid';
  }

  if (normalized === HDFC_AUTO_REFUNDED_STATUS) {
    return 'Refunded';
  }

  if (HDFC_FAILED_STATUSES.has(normalized)) {
    return 'Failed';
  }

  return 'Pending';
}

export function isLikelyUserCancelledPayment(
  orderStatus: string | undefined | null,
): boolean {
  const normalized = normalizeHdfcOrderStatus(orderStatus);

  return normalized != null && HDFC_USER_CANCELLED_STATUSES.has(normalized);
}

export function extractGatewayTransactionId(
  orderPayload: Record<string, unknown>,
): string | null {
  const candidates = [
    orderPayload.txn_id,
    orderPayload.txn_uuid,
    orderPayload.transaction_id,
    orderPayload.payment_transaction_id,
  ];

  for (const value of candidates) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }

  return null;
}

export function extractBankTxnIdFromPaymentResponse(
  response: string | null | undefined,
): string | null {
  if (!response?.trim()) {
    return null;
  }

  try {
    const meta = JSON.parse(response) as Record<string, unknown>;
    const gateway = meta.gateway;

    if (gateway && typeof gateway === 'object') {
      return extractGatewayTransactionId(
        gateway as Record<string, unknown>,
      );
    }

    return extractGatewayTransactionId(meta);
  } catch {
    return null;
  }
}

export function paymentAmountsEqual(
  left: string | number,
  right: string | number,
): boolean {
  try {
    return formatHdfcAmount(left) === formatHdfcAmount(right);
  } catch {
    return false;
  }
}

export function formatHdfcAmount(amount: string | number): string {
  const value = typeof amount === 'number' ? amount : Number(amount);

  if (Number.isNaN(value) || value < 0) {
    throw new Error('Invalid payment amount');
  }

  return value.toFixed(2);
}

export function buildGatewayOrderId(transactionId: number): string {
  const suffix = Math.random().toString(36).replace(/[^a-z0-9]/gi, '').slice(0, 6);
  const base = `KGT${String(transactionId).padStart(8, '0')}${suffix}`;

  return base.slice(0, 20);
}

/** Alphanumeric order id for checkout-before-enrollment (no DB row yet). */
export function buildCheckoutGatewayOrderId(): string {
  const timePart = Date.now().toString(36).replace(/[^a-z0-9]/gi, '');
  const randomPart = Math.random()
    .toString(36)
    .replace(/[^a-z0-9]/gi, '')
    .slice(0, 8);

  return `KG${timePart}${randomPart}`.slice(0, 20);
}

export function buildCustomerEmail(mobileNo: string): string {
  return `user${mobileNo}@khelgaon.in`;
}

export function splitCustomerName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return { firstName: 'Customer', lastName: 'User' };
  }

  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '.' };
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

export type HdfcBusinessStatus =
  | 'SUCCESS'
  | 'PENDING'
  | 'FAILED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';

export function mapStoredStatusToBusinessStatus(
  status: HdfcStoredPaymentStatus,
): HdfcBusinessStatus {
  switch (status) {
    case 'Paid':
      return 'SUCCESS';
    case 'Failed':
      return 'FAILED';
    case 'Refunded':
      return 'REFUNDED';
    case 'PartiallyRefunded':
      return 'PARTIALLY_REFUNDED';
    default:
      return 'PENDING';
  }
}

export function mapBusinessStatusToStoredStatus(
  status: HdfcBusinessStatus,
): HdfcStoredPaymentStatus {
  switch (status) {
    case 'SUCCESS':
      return 'Paid';
    case 'FAILED':
      return 'Failed';
    case 'REFUNDED':
      return 'Refunded';
    case 'PARTIALLY_REFUNDED':
      return 'PartiallyRefunded';
    default:
      return 'Pending';
  }
}

export function shouldApplyBusinessStatusTransition(
  current: HdfcBusinessStatus,
  next: HdfcBusinessStatus,
): boolean {
  if (current === next) {
    return false;
  }

  if (current === 'SUCCESS') {
    return next === 'REFUNDED' || next === 'PARTIALLY_REFUNDED';
  }

  if (current === 'REFUNDED' || current === 'PARTIALLY_REFUNDED') {
    return false;
  }

  return true;
}

export function resolveBusinessStatusFromRefundAmounts(input: {
  orderAmount: string;
  amountRefunded: string;
}): HdfcBusinessStatus {
  if (paymentAmountsEqual(input.amountRefunded, '0')) {
    return 'SUCCESS';
  }

  if (paymentAmountsEqual(input.amountRefunded, input.orderAmount)) {
    return 'REFUNDED';
  }

  return 'PARTIALLY_REFUNDED';
}

export const HDFC_ORDER_WEBHOOK_EVENTS = new Set([
  'ORDER_SUCCEEDED',
  'ORDER_FAILED',
  'ORDER_REFUNDED',
  'ORDER_REFUND_FAILED',
  'REFUND_INITIATED',
  'REFUND_MANUAL_REVIEW_NEEDED',
  'AUTO_REFUND_SUCCEEDED',
  'AUTO_REFUND_FAILED',
]);

export const HDFC_TXN_WEBHOOK_EVENTS = new Set([
  'TXN_CREATED',
  'TXN_CHARGED',
  'TXN_FAILED',
]);