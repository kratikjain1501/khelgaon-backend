import {
  buildCheckoutGatewayOrderId,
  mapHdfcOrderStatusToPaymentStatus,
  mapStoredStatusToBusinessStatus,
  resolveBusinessStatusFromRefundAmounts,
  shouldApplyBusinessStatusTransition,
} from './hdfc-payment-status.util';

describe('hdfc-payment-status.util', () => {
  it('maps DECLINED and CHARGED', () => {
    expect(mapHdfcOrderStatusToPaymentStatus('DECLINED')).toBe('Failed');
    expect(mapHdfcOrderStatusToPaymentStatus('CHARGED')).toBe('Paid');
    expect(mapHdfcOrderStatusToPaymentStatus('AUTO_REFUNDED')).toBe('Refunded');
  });

  it('maps in-progress gateway states to Pending (not success/failure)', () => {
    for (const status of [
      'NEW',
      'PENDING_VBV',
      'PENDING',
      'COD_INITIATED',
      'STARTED',
      'AUTHORIZING',
    ]) {
      expect(mapHdfcOrderStatusToPaymentStatus(status)).toBe('Pending');
      expect(mapHdfcOrderStatusToUiPaymentStatus(status)).toBe('Pending');
    }
  });

  it('prevents SUCCESS downgrade', () => {
    expect(
      shouldApplyBusinessStatusTransition('SUCCESS', 'FAILED'),
    ).toBe(false);
    expect(
      shouldApplyBusinessStatusTransition('SUCCESS', 'PENDING'),
    ).toBe(false);
    expect(
      shouldApplyBusinessStatusTransition('SUCCESS', 'REFUNDED'),
    ).toBe(true);
  });

  it('resolves refund business status from amounts', () => {
    expect(
      resolveBusinessStatusFromRefundAmounts({
        orderAmount: '100.00',
        amountRefunded: '100.00',
      }),
    ).toBe('REFUNDED');

    expect(
      resolveBusinessStatusFromRefundAmounts({
        orderAmount: '100.00',
        amountRefunded: '25.00',
      }),
    ).toBe('PARTIALLY_REFUNDED');
  });

  it('maps stored status to business', () => {
    expect(mapStoredStatusToBusinessStatus('Paid')).toBe('SUCCESS');
    expect(mapStoredStatusToBusinessStatus('PartiallyRefunded')).toBe(
      'PARTIALLY_REFUNDED',
    );
  });

  it('buildCheckoutGatewayOrderId meets HDFC order id rules', () => {
    const ids = new Set<string>();

    for (let i = 0; i < 20; i += 1) {
      const id = buildCheckoutGatewayOrderId();
      expect(id.length).toBeLessThanOrEqual(20);
      expect(id).toMatch(/^[a-zA-Z0-9]+$/);
      ids.add(id);
    }

    expect(ids.size).toBe(20);
  });
});