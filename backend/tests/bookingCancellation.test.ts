import assert from "node:assert/strict";
import test from "node:test";
import { getBookingCancellationDecision } from "../src/bookingCancellation";

const bookingDate = new Date("2026-12-12T04:00:00.000Z");
const scheduledStart = "10:00";

function booking(status: string) {
  return { status, date: bookingDate, startTime: scheduledStart };
}

test("pending bookings can be cancelled at any time", () => {
  assert.deepEqual(
    getBookingCancellationDecision(booking("Pending"), new Date("2026-12-12T09:59:00Z")),
    { allowed: true, cancellationDeadline: null },
  );
});

test("confirmed bookings can be cancelled before the two-hour deadline", () => {
  const decision = getBookingCancellationDecision(
    booking("Confirmed"),
    new Date("2026-12-12T01:59:59Z"),
  );
  assert.equal(decision.allowed, true);
  if (decision.allowed) {
    assert.equal(decision.cancellationDeadline.toISOString(), "2026-12-12T02:00:00.000Z");
  }
});

test("confirmed bookings remain cancellable with exactly two hours remaining", () => {
  const decision = getBookingCancellationDecision(
    booking("Confirmed"),
    new Date("2026-12-12T02:00:00Z"),
  );
  assert.equal(decision.allowed, true);
});

test("confirmed bookings cannot be cancelled with less than two hours remaining", () => {
  const decision = getBookingCancellationDecision(
    booking("Confirmed"),
    new Date("2026-12-12T02:00:01Z"),
  );
  assert.equal(decision.allowed, false);
  if (!decision.allowed) {
    assert.match(decision.message, /less than 2 hours away/);
  }
});

test("in-progress bookings cannot be cancelled", () => {
  assert.deepEqual(
    getBookingCancellationDecision(booking("In Progress")),
    {
      allowed: false,
      message: "Your service has already started. Cancellation is unavailable.",
    },
  );
});

test("completed bookings cannot be cancelled", () => {
  assert.equal(getBookingCancellationDecision(booking("Completed")).allowed, false);
});

test("cancelled bookings cannot be cancelled again", () => {
  assert.equal(getBookingCancellationDecision(booking("Cancelled")).allowed, false);
});
