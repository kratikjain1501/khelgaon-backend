import {
  computeHdfcReturnSignature,
  verifyHdfcReturnUrlSignature,
} from './hdfc-return-signature.util';

describe('hdfc-return-signature.util', () => {
  const responseKey = 'test_response_key';

  it('verifies sample return_url shape from HDFC docs', () => {
    const params = {
      status_id: '21',
      status: 'CHARGED',
      order_id: 'guest-test-26',
    };

    const { quoted: signature } = computeHdfcReturnSignature(params, responseKey)!;

    expect(
      verifyHdfcReturnUrlSignature({
        params: {
          ...params,
          signature,
          signature_algorithm: 'HMAC-SHA256',
        },
        responseKey,
        signature,
        signatureAlgorithm: 'HMAC-SHA256',
      }),
    ).toBe(true);
  });

  it('rejects tampered status', () => {
    const params = {
      status_id: '21',
      status: 'CHARGED',
      order_id: 'guest-test-26',
    };

    const { quoted: signature } = computeHdfcReturnSignature(params, responseKey)!;

    expect(
      verifyHdfcReturnUrlSignature({
        params: {
          ...params,
          status: 'DECLINED',
          signature,
          signature_algorithm: 'HMAC-SHA256',
        },
        responseKey,
        signature,
        signatureAlgorithm: 'HMAC-SHA256',
      }),
    ).toBe(false);
  });

  it('allows missing signature when response key is not configured', () => {
    expect(
      verifyHdfcReturnUrlSignature({
        params: { order_id: 'x', status: 'NEW' },
        responseKey: undefined,
        signature: undefined,
      }),
    ).toBe(true);
  });
});