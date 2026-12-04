import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const passwordResetTokenLifetimeMs = 15 * 60 * 1000;
export const passwordResetDemoCodeMinBytes = 24;
export const developmentPasswordResetDemoCodeMinBytes = 5;

const resetEmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const resetTokenPattern = /^[a-f0-9]{64}$/i;

export function normalizePasswordResetEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && resetEmailPattern.test(email) ? email : null;
}

export function isValidResetPassword(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 8 &&
    Buffer.byteLength(value, "utf8") <= 72
  );
}

export function createPasswordResetToken(now = Date.now()) {
  const token = randomBytes(32).toString("hex");
  return {
    token,
    tokenHash: hashPasswordResetToken(token),
    expiresAt: new Date(now + passwordResetTokenLifetimeMs),
  };
}

export function hashPasswordResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function isValidPasswordResetToken(value: unknown): value is string {
  return typeof value === "string" && resetTokenPattern.test(value);
}

export function isPasswordResetTokenExpired(
  expiresAt: Date | null | undefined,
  now = Date.now(),
): boolean {
  return !(expiresAt instanceof Date) || expiresAt.getTime() <= now;
}

export function verifyPasswordResetDemoCode(
  provided: unknown,
  configured: string | undefined,
  minimumBytes = passwordResetDemoCodeMinBytes,
): boolean {
  if (
    typeof provided !== "string" ||
    !configured ||
    Buffer.byteLength(configured, "utf8") < minimumBytes ||
    Buffer.byteLength(configured, "utf8") > 256
  ) {
    return false;
  }
  const providedBuffer = Buffer.from(provided, "utf8");
  const configuredBuffer = Buffer.from(configured, "utf8");
  return (
    providedBuffer.length === configuredBuffer.length &&
    timingSafeEqual(providedBuffer, configuredBuffer)
  );
}
