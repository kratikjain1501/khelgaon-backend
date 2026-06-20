const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export function isValidSlotTime(value: string) {
  return TIME_PATTERN.test(value.trim());
}

export function normalizeSlotTime(value: string) {
  const normalized = value.trim();
  const [hours, minutes] = normalized.split(':');

  return `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}`;
}

export function parseTimeToMinutes(value: string) {
  const normalized = normalizeSlotTime(value);
  const [hours, minutes] = normalized.split(':').map(Number);

  return hours * 60 + minutes;
}

export function formatLocalDateInputValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function getCurrentLocalMinutes() {
  const now = new Date();

  return now.getHours() * 60 + now.getMinutes();
}

export function isBookingDateInPast(bookingDate: string) {
  const today = formatLocalDateInputValue(new Date());

  return bookingDate < today;
}

export function isEndTimeAfterStartTime(startTime: string, endTime: string) {
  return parseTimeToMinutes(endTime) > parseTimeToMinutes(startTime);
}

export function isSlotEndTimePassed(bookingDate: string, endTime: string) {
  const today = formatLocalDateInputValue(new Date());

  if (bookingDate < today) {
    return true;
  }

  if (bookingDate > today) {
    return false;
  }

  return parseTimeToMinutes(endTime) <= getCurrentLocalMinutes();
}

export function isSlotBookableForDate(
  bookingDate: string,
  endTime: string,
) {
  if (isBookingDateInPast(bookingDate)) {
    return false;
  }

  return !isSlotEndTimePassed(bookingDate, endTime);
}
