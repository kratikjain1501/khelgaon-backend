import {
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
});