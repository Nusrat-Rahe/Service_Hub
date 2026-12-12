import assert from "node:assert/strict";
import test from "node:test";
import {
  estimateServiceDurationMinutes,
  getDhakaDayRange,
  schedulesOverlap,
} from "../src/bookingAssignment";
import {
  getAssignedStaffIds,
  parseStaffAssignmentIds,
} from "../src/bookingStaffAssignment";

const date = new Date("2026-12-12T03:00:00.000Z");

test("overlapping same-day assignments are unavailable", () => {
  assert.equal(
    schedulesOverlap(
      { date, startTime: "10:00", endTime: "12:00" },
      { date, startTime: "11:00", endTime: "13:00" },
    ),
    true,
  );
});

test("back-to-back assignments do not overlap", () => {
  assert.equal(
    schedulesOverlap(
      { date, startTime: "10:00", endTime: "11:00" },
      { date, startTime: "11:00", endTime: "12:00" },
    ),
    false,
  );
});

test("assignments on separate Dhaka dates do not overlap", () => {
  assert.equal(
    schedulesOverlap(
      { date, startTime: "10:00", endTime: "11:00" },
      { date: "2026-12-13T04:00:00.000Z", startTime: "10:00", endTime: "11:00" },
    ),
    false,
  );
});

test("service duration uses the upper bound from existing duration descriptions", () => {
  assert.equal(
    estimateServiceDurationMinutes("About 2-3 hours, depending on home size", "10:00", "11:00"),
    180,
  );
  assert.equal(
    estimateServiceDurationMinutes("Typically 1-3 days, depending on area", "10:00", "11:00"),
    3 * 24 * 60,
  );
});

test("long service duration blocks overlapping appointments on later dates", () => {
  assert.equal(
    schedulesOverlap(
      { date: "2026-12-11T04:00:00.000Z", startTime: "15:00", endTime: "16:00", durationMinutes: 24 * 60 },
      { date: "2026-12-12T03:00:00.000Z", startTime: "14:00", endTime: "15:00" },
    ),
    true,
  );
});

test("Dhaka day ranges match the stored booking date timezone", () => {
  const range = getDhakaDayRange(date);
  assert.equal(range.start.toISOString(), "2026-12-11T18:00:00.000Z");
  assert.equal(range.end.toISOString(), "2026-12-12T18:00:00.000Z");
});

test("invalid booking times fail closed", () => {
  assert.throws(
    () => schedulesOverlap(
      { date, startTime: "25:00", endTime: "26:00" },
      { date, startTime: "10:00", endTime: "11:00" },
    ),
    /invalid time/,
  );
});

test("staff assignment accepts multiple unique ObjectIds", () => {
  const result = parseStaffAssignmentIds({
    staffIds: [
      "64b000000000000000000001",
      "64b000000000000000000002",
    ],
  });
  assert.deepEqual(result, {
    staffIds: ["64b000000000000000000001", "64b000000000000000000002"],
  });
});

test("staff assignment accepts the legacy single staffId payload", () => {
  assert.deepEqual(
    parseStaffAssignmentIds({ staffId: "64b000000000000000000001" }),
    { staffIds: ["64b000000000000000000001"] },
  );
});

test("staff assignment rejects duplicate or malformed ObjectIds", () => {
  assert.match(
    parseStaffAssignmentIds({
      staffIds: ["64b000000000000000000001", "64B000000000000000000001"],
    }).error ?? "",
    /only be selected once/,
  );
  assert.match(
    parseStaffAssignmentIds({ staffIds: ["not-an-object-id"] }).error ?? "",
    /valid staff members/,
  );
});

test("legacy booking assignment IDs remain available when the new array is empty", () => {
  assert.deepEqual(
    getAssignedStaffIds({
      assignedStaffIds: [],
      assignedStaffId: "64b000000000000000000001",
    }),
    ["64b000000000000000000001"],
  );
});

test("booking assignment reads and deduplicates all assigned staff IDs", () => {
  assert.deepEqual(
    getAssignedStaffIds({
      assignedStaffIds: [
        "64b000000000000000000001",
        "64b000000000000000000002",
        "64B000000000000000000001",
      ],
      assignedStaffId: "64b000000000000000000001",
    }),
    ["64b000000000000000000001", "64b000000000000000000002"],
  );
});
