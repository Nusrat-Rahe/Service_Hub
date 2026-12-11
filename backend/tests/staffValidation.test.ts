import assert from "node:assert/strict";
import test from "node:test";
import {
  isNonEmptyString,
  isStaffPhoneNumber,
  isStaffStatus,
} from "../src/staffValidation";

test("staff names and addresses must be nonempty and within their limits", () => {
  assert.equal(isNonEmptyString("  Alex Green  ", 100), true);
  assert.equal(isNonEmptyString("   ", 100), false);
  assert.equal(isNonEmptyString("x".repeat(101), 100), false);
});

test("staff phone validation accepts formatted numbers with enough digits", () => {
  assert.equal(isStaffPhoneNumber("+880 1712-345678"), true);
  assert.equal(isStaffPhoneNumber("123-456"), false);
  assert.equal(isStaffPhoneNumber("01712AB5678"), false);
});

test("staff status only accepts Active or Inactive", () => {
  assert.equal(isStaffStatus("Active"), true);
  assert.equal(isStaffStatus("Inactive"), true);
  assert.equal(isStaffStatus("Deleted"), false);
});
