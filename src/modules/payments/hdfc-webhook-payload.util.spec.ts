import { parseHdfcWebhookBody } from './hdfc-webhook-payload.util';

describe('hdfc-webhook-payload.util', () => {
  it('parses order event payload', () => {
    const parsed = parseHdfcWebhookBody({
      id: 'evt_test_1',
      event_name: 'ORDER_SUCCEEDED',
      date_created: '2026-01-01T00:00:00Z',
      content: {
        order: {
          order_id: 'KG123',
          status: 'CHARGED',
          amount: '100.00',
        },
      },
    });

    expect(parsed?.eventId).toBe('evt_test_1');
    expect(parsed?.eventName).toBe('ORDER_SUCCEEDED');
    expect(parsed?.gatewayOrderId).toBe('KG123');
    expect(parsed?.mandateEvent).toBe(false);
  });

  it('detects mandate events', () => {
    const parsed = parseHdfcWebhookBody({
      id: 'evt_m1',
      event_name: 'MANDATE_CREATED',
      content: { mandate: { id: 'm1' } },
    });

    expect(parsed?.mandateEvent).toBe(true);
    expect(parsed?.gatewayOrderId).toBeNull();
  });
});