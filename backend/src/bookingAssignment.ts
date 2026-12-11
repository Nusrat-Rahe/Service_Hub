export type BookingSchedule = {
  date: Date | string;
  startTime: string;
  endTime: string;
  durationMinutes?: number;
};

function dhakaDateKey(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new Error("Booking schedule contains an invalid date.");
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${values.year}-${values.month}-${values.day}`;
}

function timeInMinutes(value: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) {
    throw new Error("Booking schedule contains an invalid time.");
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

export function estimateServiceDurationMinutes(
  description: string,
  startTime: string,
  endTime: string,
): number {
  const slotDuration = timeInMinutes(endTime) - timeInMinutes(startTime);
  if (slotDuration <= 0) {
    throw new Error("Booking schedule has an end time that does not follow its start time.");
  }

  const range = /(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*(hours?|hrs?|days?)/i.exec(description);
  const single = range ?? /(\d+(?:\.\d+)?)\s*(hours?|hrs?|days?)/i.exec(description);
  const unit = range ? range[3] : single?.[2];
  const quantity = range ? Number(range[2]) : single ? Number(single[1]) : 0;
  const durationMinutes = unit?.toLowerCase().startsWith("day")
    ? quantity * 24 * 60
    : quantity * 60;
  const severalDays = /several\s+days?/i.test(description) ? 3 * 24 * 60 : 0;
  return Math.max(slotDuration, durationMinutes, severalDays);
}

export function getScheduleBounds(schedule: BookingSchedule) {
  const dateKey = dhakaDateKey(schedule.date);
  const start = new Date(`${dateKey}T${schedule.startTime}:00+06:00`);
  const slotEnd = timeInMinutes(schedule.endTime);
  const slotStart = timeInMinutes(schedule.startTime);
  if (slotStart >= slotEnd) {
    throw new Error("Booking schedule has an end time that does not follow its start time.");
  }
  const durationMinutes = schedule.durationMinutes === undefined
    ? slotEnd - slotStart
    : Math.max(slotEnd - slotStart, schedule.durationMinutes);
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    throw new Error("Booking schedule contains an invalid service duration.");
  }
  return {
    start,
    end: new Date(start.getTime() + durationMinutes * 60_000),
  };
}

export function getDhakaDayRange(value: Date | string) {
  const dateKey = dhakaDateKey(value);
  const [year, month, day] = dateKey.split("-").map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
  return {
    start: new Date(`${dateKey}T00:00:00+06:00`),
    end: new Date(`${nextDate}T00:00:00+06:00`),
  };
}

export function schedulesOverlap(left: BookingSchedule, right: BookingSchedule): boolean {
  const leftBounds = getScheduleBounds(left);
  const rightBounds = getScheduleBounds(right);
  return leftBounds.start < rightBounds.end && rightBounds.start < leftBounds.end;
}

export const activeAssignmentBookingStatuses = ["Pending", "Confirmed", "In Progress"] as const;
