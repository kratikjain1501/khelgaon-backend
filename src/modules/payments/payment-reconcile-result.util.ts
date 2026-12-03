import {
  type HdfcStoredPaymentStatus,
  mapHdfcOrderStatusToPaymentStatus,
} from './hdfc-payment-status.util';

export type GatewayReconcileResult = {
  orderId: string | null;
  gatewayStatus: string | null;
  paymentStatus: string | null;
  storedPaymentStatus: HdfcStoredPaymentStatus;
  context: 'enrollment' | 'booking' | null;
  referenceId: number | null;
  fulfillmentCompleted: boolean;
  checkoutOnly?: boolean;
  checkoutContext?: 'enrollment' | 'booking';
  amountMismatch?: boolean;
};

export type GatewayReconcileWebhookResult = GatewayReconcileResult & {
  transitionedToSuccess: boolean;
};

export function normalizeGatewayReconcileResult(
  value: unknown,
): GatewayReconcileResult {
  const record =
    value && typeof value === 'object'
      ? (value as Record<string, unknown>)
      : {};

  const gatewayStatus =
    typeof record.gatewayStatus === 'string' ? record.gatewayStatus : null;

  const storedPaymentStatus =
    typeof record.storedPaymentStatus === 'string'
      ? (record.storedPaymentStatus as HdfcStoredPaymentStatus)
      : mapHdfcOrderStatusToPaymentStatus(gatewayStatus);

  const context =
    record.context === 'enrollment' || record.context === 'booking'
      ? record.context
      : record.checkoutContext === 'enrollment' ||
          record.checkoutContext === 'booking'
        ? record.checkoutContext
        : null;

  return {
    orderId: typeof record.orderId === 'string' ? record.orderId : null,
    gatewayStatus,
    paymentStatus:
      typeof record.paymentStatus === 'string' ? record.paymentStatus : null,
    storedPaymentStatus,
    context,
    referenceId:
      typeof record.referenceId === 'number' ? record.referenceId : null,
    fulfillmentCompleted: record.fulfillmentCompleted === true,
    checkoutOnly: record.checkoutOnly === true,
    checkoutContext:
      record.checkoutContext === 'enrollment' ||
      record.checkoutContext === 'booking'
        ? record.checkoutContext
        : undefined,
    amountMismatch: record.amountMismatch === true,
  };
}