type SupportContentValidation =
  | { ok: true; subject: string; message: string }
  | { ok: false; error: string };

export function validateSupportContent(
  input: unknown,
  requireSubject = true,
): SupportContentValidation {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return {
      ok: false,
      error: requireSubject
        ? "Enter a subject and message."
        : "Enter a message.",
    };
  }

  const body = input as Record<string, unknown>;
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (requireSubject && (!subject || subject.length > 160)) {
    return {
      ok: false,
      error: "Subject must be between 1 and 160 characters.",
    };
  }
  if (!message || message.length > 3000) {
    return {
      ok: false,
      error: "Message must be between 1 and 3000 characters.",
    };
  }
  return { ok: true, subject, message };
}
