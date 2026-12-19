import { validate } from 'class-validator';
import { CompleteEnrollmentAfterPaymentDto } from './complete-enrollment-after-payment.dto';

describe('CompleteEnrollmentAfterPaymentDto', () => {
  it('rejects missing checkoutToken', async () => {
    const dto = new CompleteEnrollmentAfterPaymentDto();
    dto.orderId = 'order-1';
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'checkoutToken')).toBe(
      true,
    );
  });
});