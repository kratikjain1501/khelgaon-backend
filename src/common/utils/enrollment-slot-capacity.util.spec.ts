import {
  slotHasEnrollmentCapacity,
} from './enrollment-slot-capacity.util';

describe('slotHasEnrollmentCapacity', () => {
  it('allows enrollment when occupied count is below sport capacity', () => {
    expect(slotHasEnrollmentCapacity(49, 50)).toBe(true);
    expect(slotHasEnrollmentCapacity(0, 50)).toBe(true);
  });

  it('blocks enrollment when occupied count reaches sport capacity', () => {
    expect(slotHasEnrollmentCapacity(50, 50)).toBe(false);
    expect(slotHasEnrollmentCapacity(51, 50)).toBe(false);
  });
});