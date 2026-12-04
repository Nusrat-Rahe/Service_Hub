import assert from "node:assert/strict";
import test from "node:test";
import {
  createPasswordResetToken,
  developmentPasswordResetDemoCodeMinBytes,
  hashPasswordResetToken,
  isPasswordResetTokenExpired,
  isValidPasswordResetToken,
  isValidResetPassword,
  normalizePasswordResetEmail,
  passwordResetDemoCodeMinBytes,
  passwordResetTokenLifetimeMs,
  verifyPasswordResetDemoCode,
} from "../src/passwordReset";

test("normalizes valid emails and rejects invalid addresses", () => {
  assert.equal(normalizePasswordResetEmail("  User@Example.com "), "user@example.com");
  assert.equal(normalizePasswordResetEmail("invalid"), null);
  assert.equal(normalizePasswordResetEmail("x".repeat(250) + "@example.com"), null);
});

test("validates reset passwords using the bcrypt byte limit", () => {
  assert.equal(isValidResetPassword("eight123"), true);
  assert.equal(isValidResetPassword("short"), false);
  assert.equal(isValidResetPassword("é".repeat(37)), false);
  assert.equal(isValidResetPassword("x".repeat(72)), true);
});

test("creates a hashed random token with a short expiry", () => {
  const now = 1_800_000_000_000;
  const reset = createPasswordResetToken(now);
  assert.match(reset.token, /^[a-f0-9]{64}$/);
  assert.equal(isValidPasswordResetToken(reset.token), true);
  assert.notEqual(reset.tokenHash, reset.token);
  assert.equal(reset.tokenHash, hashPasswordResetToken(reset.token));
  assert.equal(reset.expiresAt.getTime(), now + passwordResetTokenLifetimeMs);
  assert.equal(isPasswordResetTokenExpired(reset.expiresAt, now), false);
  assert.equal(isPasswordResetTokenExpired(reset.expiresAt, reset.expiresAt.getTime()), true);
  assert.equal(isPasswordResetTokenExpired(undefined, now), true);
  assert.equal(isValidPasswordResetToken("not-a-reset-token"), false);
});

test("compares the private demo code without accepting missing or weak configuration", () => {
  const configuredCode = "a-private-demo-code-longer-than-24-bytes";
  assert.equal(verifyPasswordResetDemoCode(configuredCode, configuredCode), true);
  assert.equal(verifyPasswordResetDemoCode("wrong-code", configuredCode), false);
  assert.equal(verifyPasswordResetDemoCode(configuredCode, undefined), false);
  assert.equal(verifyPasswordResetDemoCode("short", "short"), false);
});

test("allows 5-byte demo codes only when the development minimum is explicitly selected", () => {
  const shortCode = "12345";
  assert.equal(
    verifyPasswordResetDemoCode(shortCode, shortCode, developmentPasswordResetDemoCodeMinBytes),
    true,
  );
  assert.equal(
    verifyPasswordResetDemoCode(shortCode, shortCode, passwordResetDemoCodeMinBytes),
    false,
  );
});
