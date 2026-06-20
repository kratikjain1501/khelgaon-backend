import { and, eq, inArray, isNotNull, ne, or, type SQL } from 'drizzle-orm';
import { bookings } from '../../database/schema';
import {
  formatLocalDateInputValue,
  parseTimeToMinutes,
} from './booking-slot-time.util';

export type BookingSlotOccupancy = {
  bookingId?: number;
  slotId: number;
  bookingDate: string | Date | null;
  rescheduledSlotId: number | null;
  rescheduledDate: string | Date | null;
  slotStartTime?: string | null;
  slotEndTime?: string | null;
  rescheduledStartTime?: string | null;
  rescheduledEndTime?: string | null;
};

export type SlotTimeWindow = {
  slotId: number;
  startTime: string;
  endTime: string;
};

export function normalizeBookingDate(
  value: string | Date | null | undefined,
): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    return formatLocalDateInputValue(value);
  }

  const trimmed = String(value).trim();

  if (!trimmed) {
    return null;
  }

  return trimmed.slice(0, 10);
}

export function doSlotTimeWindowsOverlap(
  left: Pick<SlotTimeWindow, 'startTime' | 'endTime'>,
  right: Pick<SlotTimeWindow, 'startTime' | 'endTime'>,
) {
  const leftStart = parseTimeToMinutes(String(left.startTime));
  const leftEnd = parseTimeToMinutes(String(left.endTime));
  const rightStart = parseTimeToMinutes(String(right.startTime));
  const rightEnd = parseTimeToMinutes(String(right.endTime));

  return leftStart < rightEnd && rightStart < leftEnd;
}

export function buildBookedSlotWindows(
  records: BookingSlotOccupancy[],
  bookingDate: string,
  excludeBookingId?: number,
): SlotTimeWindow[] {
  const normalizedDate = normalizeBookingDate(bookingDate);
  const windows: SlotTimeWindow[] = [];

  if (!normalizedDate) {
    return windows;
  }

  for (const record of records) {
    if (
      excludeBookingId !== undefined &&
      record.bookingId === excludeBookingId
    ) {
      continue;
    }

    if (
      normalizeBookingDate(record.bookingDate) === normalizedDate &&
      record.slotStartTime &&
      record.slotEndTime
    ) {
      windows.push({
        slotId: record.slotId,
        startTime: String(record.slotStartTime),
        endTime: String(record.slotEndTime),
      });
    }

    if (
      normalizeBookingDate(record.rescheduledDate) === normalizedDate &&
      record.rescheduledSlotId !== null &&
      record.rescheduledStartTime &&
      record.rescheduledEndTime
    ) {
      windows.push({
        slotId: record.rescheduledSlotId,
        startTime: String(record.rescheduledStartTime),
        endTime: String(record.rescheduledEndTime),
      });
    }
  }

  return windows;
}

export function isSlotWindowAvailable(
  candidate: SlotTimeWindow,
  bookedWindows: SlotTimeWindow[],
) {
  return !bookedWindows.some((booked) =>
    doSlotTimeWindowsOverlap(candidate, booked),
  );
}

export function collectBookedSlotIdsForDate(
  records: BookingSlotOccupancy[],
  bookingDate: string,
) {
  const bookedSlotIds = new Set<number>();
  const normalizedDate = normalizeBookingDate(bookingDate);

  if (!normalizedDate) {
    return bookedSlotIds;
  }

  for (const record of records) {
    if (normalizeBookingDate(record.bookingDate) === normalizedDate) {
      bookedSlotIds.add(record.slotId);
    }

    if (
      normalizeBookingDate(record.rescheduledDate) === normalizedDate &&
      record.rescheduledSlotId !== null
    ) {
      bookedSlotIds.add(record.rescheduledSlotId);
    }
  }

  return bookedSlotIds;
}

export function buildActiveBookingSlotConflictCondition(
  sportsId: number,
  slotId: number,
  bookingDate: string,
  activeStatusIds: readonly number[],
  excludeBookingId?: number,
): SQL | undefined {
  const conditions: SQL[] = [
    eq(bookings.sportsId, sportsId),
    inArray(bookings.status, [...activeStatusIds]),
    or(
      and(
        eq(bookings.slotId, slotId),
        eq(bookings.bookingDate, bookingDate),
      ),
      and(
        isNotNull(bookings.rescheduledSlotId),
        isNotNull(bookings.rescheduledDate),
        eq(bookings.rescheduledSlotId, slotId),
        eq(bookings.rescheduledDate, bookingDate),
      ),
    )!,
  ];

  if (excludeBookingId !== undefined) {
    conditions.push(ne(bookings.bookingId, excludeBookingId));
  }

  return and(...conditions);
}
