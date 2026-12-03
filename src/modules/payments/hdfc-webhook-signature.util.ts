import { createHmac, timingSafeEqual } from 'crypto';

/**
 * Verifies Juspay / HDFC SmartGateway webhook signatures when configured.
 * Accepts hex or base64 digests in common header names.
 */
export function verifyHdfcWebhookSignature(input: {
  responseKey: string | undefined;
  rawBody: string;
  signatureHeader: string | undefined;
}): boolean {
  if (!input.responseKey?.trim()) {
    return true;
  }

  const provided = input.signatureHeader?.trim();

  if (!provided) {
    return false;
  }

  const digestHex = createHmac('sha256', input.responseKey)
    .update(input.rawBody)
    .digest('hex');

  const digestBase64 = createHmac('sha256', input.responseKey)
    .update(input.rawBody)
    .digest('base64');

  const candidates = [digestHex, digestBase64.toLowerCase(), digestBase64];

  for (const expected of candidates) {
    if (expected.length !== provided.length) {
      continue;
    }

    try {
      if (timingSafeEqual(Buffer.from(expected), Buffer.from(provided))) {
        return true;
      }
    } catch {
      // length mismatch — try next
    }
  }

  return false;
}