"use client";

import Link from "next/link";
import { useState, type SubmitEvent } from "react";
import { KeyRound } from "lucide-react";
import { requestPasswordReset } from "@/lib/auth";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [canContinue, setCanContinue] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setCanContinue(false);
    setIsSubmitting(true);
    try {
      const result = await requestPasswordReset(email.trim());
      if (result.accountExists === false) {
        setError(result.message ?? "No active account was found for this email.");
        return;
      }
      if (process.env.NODE_ENV === "development" && result.accountExists !== true) {
        setError("Could not verify this email. Make sure the backend is running in development mode.");
        return;
      }
      setMessage(result.message ?? "If an active account matches this email, you can continue with the password reset process.");
      setCanContinue(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the password reset process.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-page-inner">
        <Link className="auth-page-back" href="/login">Back to sign in</Link>
        <section className="auth-page-card">
          <span className="auth-page-icon"><KeyRound aria-hidden="true" size={21} /></span>
          <span className="auth-page-eyebrow">ACCOUNT RECOVERY</span>
          <h1>Forgot password?</h1>
          <p>Enter your account email to start the password reset process.</p>
          <form className="auth-form auth-page-form" onSubmit={handleSubmit}>
            <label htmlFor="forgot-password-email">Email address</label>
            <input
              autoComplete="email"
              id="forgot-password-email"
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
              type="email"
              value={email}
            />
            {error && <p className="auth-page-feedback is-error" role="alert">{error}</p>}
            {message && <p className="auth-page-feedback" role="status">{message}</p>}
            <button className="button auth-submit" disabled={isSubmitting} type="submit">
              {isSubmitting ? "Checking..." : "Submit"}
            </button>
          </form>
          {canContinue && (
            <Link className="auth-page-continue" href="/reset-password">
              Continue to password reset
            </Link>
          )}
        </section>
      </div>
    </main>
  );
}
