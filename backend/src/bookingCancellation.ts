const cancellationWindowMs = 2 * 60 * 60 * 1000;

export type CancellableBooking = {
  status: string;
  date: Date | string;
  startTime: string;
};

export type BookingCancellationDecision =
  | { allowed: true; cancellationDeadline: Date | null }
  | { allowed: false; message: string };

function dhakaDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function getBookingCancellationDecision(
  booking: CancellableBooking,
  now = new Date(),
): BookingCancellationDecision {
  if (booking.status === "Pending") {
    return { allowed: true, cancellationDeadline: null };
  }
  if (booking.status === "Confirmed") {
    const date = new Date(booking.date);
    if (
      !Number.isFinite(date.getTime()) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(booking.startTime)
    ) {
      return {
        allowed: false,
        message: "The scheduled service time could not be verified. Please contact support.",
      };
    }

    const scheduledStart = new Date(
      `${dhakaDateKey(date)}T${booking.startTime}:00+06:00`,
    );
    if (!Number.isFinite(scheduledStart.getTime())) {
      return {
        allowed: false,
        message: "The scheduled service time could not be verified. Please contact support.",
      };
    }
    const cancellationDeadline = new Date(
      scheduledStart.getTime() - cancellationWindowMs,
    );
    if (scheduledStart.getTime() - now.getTime() < cancellationWindowMs) {
      return {
        allowed: false,
        message:
          "Online cancellation is no longer available because your scheduled service is less than 2 hours away. Please contact our support team for assistance.",
      };
    }
    return { allowed: true, cancellationDeadline };
  }
  if (booking.status === "In Progress") {
    return {
      allowed: false,
      message: "Your service has already started. Cancellation is unavailable.",
    };
  }
  if (booking.status === "Completed") {
    return { allowed: false, message: "Completed bookings cannot be cancelled." };
  }
  if (booking.status === "Cancelled") {
    return { allowed: false, message: "This booking has already been cancelled." };
  }
  return { allowed: false, message: "This booking cannot be cancelled." };
}
