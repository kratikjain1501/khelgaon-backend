import { createHmac, timingSafeEqual } from 'crypto';

/**
 * HDFC / Juspay return_url HMAC-SHA256 (Response Key).
 * @see https://smartgateway.hdfcbank.com/docs/smartgateway-api-reference/docs/resources/hmac-signature-verification-for-return-url
 */
function quotePlus(value: string): string {
  return encodeURIComponent(value).replace(/%20/g, '+');
}

/** Params not sent by the gateway must not be included in HMAC payload. */
export function pickHdfcReturnSignatureParams(
  params: Record<string, string>,
): Record<string, string> {
  const skipKeys = new Set([
    'signature',
    'signature_algorithm',
    'mobileNo',
    'orderId',
    'paymentError',
    'paymentErrorDetail',
  ]);

  const filtered: Record<string, string> = {};

  for (const [key, rawValue] of Object.entries(params)) {
    if (skipKeys.has(key)) {
      continue;
    }

    const value = String(rawValue ?? '');

    if (value.length === 0) {
      continue;
    }

    filtered[key] = value;
  }

  return filtered;
}

export function buildHdfcReturnSignaturePayload(
  params: Record<string, string>,
): string | null {
  const filtered = pickHdfcReturnSignatureParams(params);
  const keys = Object.keys(filtered);

  if (keys.length === 0) {
    return null;
  }

  const pairs = keys.map((key) => ({
    encodedKey: quotePlus(key),
    encodedValue: quotePlus(filtered[key]),
  }));

  pairs.sort((left, right) =>
    left.encodedKey < right.encodedKey
      ? -1
      : left.encodedKey > right.encodedKey
        ? 1
        : 0,
  );

  const joined = pairs
    .map((pair) => `${pair.encodedKey}=${pair.encodedValue}`)
    .join('&');

  return quotePlus(joined);
}

export function computeHdfcReturnSignature(
  params: Record<string, string>,
  responseKey: string,
): { quoted: string; base64: string } | null {
  const encodedString = buildHdfcReturnSignaturePayload(params);

  if (!encodedString) {
    return null;
  }

  const base64 = createHmac('sha256', responseKey)
    .update(encodedString, 'utf8')
    .digest('base64');

  return {
    base64,
    quoted: quotePlus(base64),
  };
}

function safeEqualStrings(left: string, right: string) {
  if (left.length !== right.length) {
    return false;
  }

  try {
    return timingSafeEqual(Buffer.from(left), Buffer.from(right));
  } catch {
    return false;
  }
}

function signatureCandidates(signature: string): string[] {
  const trimmed = signature.trim();
  const out = new Set<string>([trimmed]);

  try {
    out.add(decodeURIComponent(trimmed));
  } catch {
    // ignore
  }

  try {
    out.add(decodeURIComponent(trimmed.replace(/\+/g, '%20')));
  } catch {
    // ignore
  }

  return [...out];
}

export function verifyHdfcReturnUrlSignature(input: {
  params: Record<string, string>;
  responseKey: string | undefined;
  signature?: string | undefined;
  signatureAlgorithm?: string | undefined;
}): boolean {
  if (!input.responseKey?.trim()) {
    return true;
  }

  const signature = input.signature?.trim();

  if (!signature) {
    return false;
  }

  const algo = input.signatureAlgorithm?.trim().toUpperCase();

  if (algo && algo !== 'HMAC-SHA256') {
    return false;
  }

  const expected = computeHdfcReturnSignature(input.params, input.responseKey);

  if (!expected) {
    return false;
  }

  for (const provided of signatureCandidates(signature)) {
    if (safeEqualStrings(expected.quoted, provided)) {
      return true;
    }

    if (safeEqualStrings(expected.base64, provided)) {
      return true;
    }

    if (safeEqualStrings(expected.quoted, quotePlus(provided))) {
      return true;
    }
  }

  return false;
}