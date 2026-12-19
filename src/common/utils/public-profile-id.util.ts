import { randomBytes } from 'crypto';

/** Non-guessable public identifier for /user/:publicProfileId URLs and QR codes. */
export function generatePublicProfileId(): string {
  return randomBytes(18).toString('base64url');
}