import {
  isOpenPaymentCheckoutStatus,
  validateProvidedMobileMatchesOrderOwnership,
} from './payment-order-ownership.util';

describe('payment-order-ownership.util', () => {
  it('allows confirm when client mobile matches checkout', () => {
    expect(
      validateProvidedMobileMatchesOrderOwnership('8302207268', {
        checkoutMobile: '8302207268',
        linkedRecordMobile: null,
      }),
    ).toEqual({ valid: true });
  });

  it('allows confirm when client mobile matches linked enrollment only', () => {
    expect(
      validateProvidedMobileMatchesOrderOwnership('9999888877', {
        checkoutMobile: '8302207268',
        linkedRecordMobile: '9999888877',
      }),
    ).toEqual({ valid: true });
  });

  it('rejects when client mobile matches neither authoritative source', () => {
    expect(
      validateProvidedMobileMatchesOrderOwnership('1111222233', {
        checkoutMobile: '8302207268',
        linkedRecordMobile: null,
      }).valid,
    ).toBe(false);
  });

  it('does not reject when linked record is missing but checkout matches', () => {
    expect(
      validateProvidedMobileMatchesOrderOwnership('8302207268', {
        checkoutMobile: '8302207268',
        linkedRecordMobile: undefined,
      }),
    ).toEqual({ valid: true });
  });

  it('skips check when no client mobile is provided', () => {
    expect(
      validateProvidedMobileMatchesOrderOwnership(undefined, {
        checkoutMobile: '8302207268',
      }),
    ).toEqual({ valid: true });
  });

  it('does not false-reject when no enrollment link exists (orphan transaction)', () => {
    expect(
      validateProvidedMobileMatchesOrderOwnership('8302207268', {
        checkoutMobile: '8302207268',
        linkedRecordMobile: null,
      }),
    ).toEqual({ valid: true });
  });

  it('detects open checkout statuses', () => {
    expect(isOpenPaymentCheckoutStatus('open')).toBe(true);
    expect(isOpenPaymentCheckoutStatus('initiated')).toBe(true);
    expect(isOpenPaymentCheckoutStatus('completed')).toBe(false);
  });
});