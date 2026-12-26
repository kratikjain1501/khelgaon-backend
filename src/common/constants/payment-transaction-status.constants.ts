/** Stored values on `payment_transaction.status` (HDFC mapping). */
export const PAYMENT_TRANSACTION_STATUSES = [
  'Pending',
  'Paid',
  'Failed',
  'Refunded',
  'PartiallyRefunded',
] as const;

export type PaymentTransactionStatus =
  (typeof PAYMENT_TRANSACTION_STATUSES)[number];