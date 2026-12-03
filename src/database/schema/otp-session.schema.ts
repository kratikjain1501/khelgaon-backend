import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const otpSession = pgTable('otp_session', {
  otpSessionId: serial('otp_session_id').primaryKey(),
  mobileNo: text('mobile_no').notNull(),
  purpose: text('purpose').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  attemptCount: integer('attempt_count').default(0).notNull(),
  providerRequestId: text('provider_request_id'),
  createdOn: timestamp('created_on', { withTimezone: true }),
});
