import assert from "node:assert/strict";
import test from "node:test";
import { validateSupportContent } from "../src/supportValidation";

test("trims and validates a new support conversation", () => {
  assert.deepEqual(
    validateSupportContent({ subject: "  Booking help  ", message: "  Please help.  " }),
    { ok: true, subject: "Booking help", message: "Please help." },
  );
});

test("validates follow-up messages without requiring a subject", () => {
  assert.deepEqual(
    validateSupportContent({ message: "  Any update?  " }, false),
    { ok: true, subject: "", message: "Any update?" },
  );
});

test("rejects malformed, empty, and oversized support content", () => {
  assert.equal(validateSupportContent(null).ok, false);
  assert.equal(validateSupportContent({ subject: " ", message: "help" }).ok, false);
  assert.equal(validateSupportContent({ subject: "x".repeat(161), message: "help" }).ok, false);
  assert.equal(validateSupportContent({ subject: "help", message: " " }).ok, false);
  assert.equal(validateSupportContent({ message: "x".repeat(3001) }, false).ok, false);
});
