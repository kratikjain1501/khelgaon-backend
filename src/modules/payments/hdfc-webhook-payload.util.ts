export type ParsedHdfcWebhookEvent = {
  eventId: string;
  eventName: string;
  dateCreated: string | null;
  gatewayOrderId: string | null;
  order: Record<string, unknown> | null;
  mandateEvent: boolean;
  raw: Record<string, unknown>;
};

export function parseHdfcWebhookBody(
  body: unknown,
): ParsedHdfcWebhookEvent | null {
  if (!body || typeof body !== 'object') {
    return null;
  }

  const raw = body as Record<string, unknown>;
  const eventId = typeof raw.id === 'string' ? raw.id.trim() : '';
  const eventName =
    typeof raw.event_name === 'string' ? raw.event_name.trim() : '';

  if (!eventId || !eventName) {
    return null;
  }

  const dateCreated =
    typeof raw.date_created === 'string' ? raw.date_created : null;

  const content =
    raw.content && typeof raw.content === 'object'
      ? (raw.content as Record<string, unknown>)
      : null;

  let order: Record<string, unknown> | null = null;
  let mandateEvent = false;

  if (content) {
    if (content.order && typeof content.order === 'object') {
      order = content.order as Record<string, unknown>;
    } else if (content.mandate || content.notification) {
      mandateEvent = true;
    }
  }

  const gatewayOrderId = extractOrderId(order);

  return {
    eventId,
    eventName,
    dateCreated,
    gatewayOrderId,
    order,
    mandateEvent,
    raw,
  };
}

export function extractOrderId(
  order: Record<string, unknown> | null,
): string | null {
  if (!order) {
    return null;
  }

  const candidates = [order.order_id, order.orderId, order.id];

  for (const value of candidates) {
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }

  return null;
}

export function extractTxnFromOrderContent(order: Record<string, unknown> | null) {
  if (!order) {
    return null;
  }

  const txnList = order.txn_detail ?? order.txn_details ?? order.transactions;

  if (Array.isArray(txnList) && txnList.length > 0) {
    const latest = txnList[txnList.length - 1];
    if (latest && typeof latest === 'object') {
      return latest as Record<string, unknown>;
    }
  }

  if (order.txn && typeof order.txn === 'object') {
    return order.txn as Record<string, unknown>;
  }

  return {
    txn_id: order.txn_id,
    txn_uuid: order.txn_uuid,
    payment_method: order.payment_method,
    bank_error_code: order.bank_error_code,
    bank_error_message: order.bank_error_message,
    status: order.status,
  };
}