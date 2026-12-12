import assert from "node:assert/strict";
import test from "node:test";
import { normalizeBangladeshPhone } from "../src/profileValidation";

test("normalizes Bangladesh phone formatting and rejects invalid numbers", () => {
  assert.equal(normalizeBangladeshPhone(" 01712-345678 "), "01712345678");
  assert.equal(normalizeBangladeshPhone("+880 1712 345678"), "+8801712345678");
  assert.equal(normalizeBangladeshPhone("8801712345678"), "8801712345678");
  assert.equal(normalizeBangladeshPhone(""), "");
  assert.equal(normalizeBangladeshPhone("01912345"), null);
  assert.equal(normalizeBangladeshPhone("02123456789"), null);
});
