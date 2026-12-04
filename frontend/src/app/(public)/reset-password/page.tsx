"use client";

import Link from "next/link";
import { useState, type SubmitEvent } from "react";
import { KeyRound } from "lucide-react";
import PasswordField from "@/components/auth/PasswordField";
import {
  createDemoPasswordResetToken,
  resetPassword,
} from "@/lib/auth";

type ResetStep = "verify" | "password" | "complete";

export default function ResetPasswordPage() {
  const [step, setStep] = useState<ResetStep>("verify");
  const [email, setEmail] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleVerify(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    setIsSubmitting(true);
    try {
      const result = await createDemoPasswordResetToken(email.trim(), demoCode);
      if (!result.resetToken) {
        throw new Error("The server did not return a password reset token.");
      }
      setToken(result.resetToken);
      setDemoCode("");
      setStep("password");
      setMessage(result.message ?? "Verification succeeded.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not verify the reset request.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReset(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (new TextEncoder().encode(password).length > 72) {
      setError("Password must be no more than 72 bytes.");
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await resetPassword(token, password);
      setToken("");
      setPassword("");
      setConfirmPassword("");
      setStep("complete");
      setMessage(result.message ?? "Your password has been reset. You can now sign in.");
    } catch (cause) {
      const resetError = cause instanceof Error ? cause.message : "Could not reset your password.";
      setError(resetError);
      if (resetError.toLowerCase().includes("invalid") || resetError.toLowerCase().includes("expired")) {
        setToken("");
        setStep("verify");
      }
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
          <h1>{step === "complete" ? "Password updated" : "Reset your password"}</h1>
          <p>
            {step === "verify" && "Verify the account email with the verification code configured by the ServiceHub administrator."}
            {step === "password" && "Choose a new password for your account."}
            {step === "complete" && "Your new password is ready to use."}
          </p>

          {step === "verify" && (
            <form className="auth-form auth-page-form" onSubmit={handleVerify}>
              <label htmlFor="reset-password-email">Email address</label>
              <input
                autoComplete="email"
                id="reset-password-email"
                maxLength={254}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                type="email"
                value={email}
              />
              <label htmlFor="reset-demo-code">Verification code</label>
              <input
                autoComplete="off"
                id="reset-demo-code"
                maxLength={256}
                onChange={(event) => setDemoCode(event.target.value)}
                placeholder="Enter your verification code"
                required
                type="password"
                value={demoCode}
              />
              {error && <p className="auth-page-feedback is-error" role="alert">{error}</p>}
              <button className="button auth-submit" disabled={isSubmitting} type="submit">
                {isSubmitting ? "Verifying..." : "Verify and continue"}
              </button>
            </form>
          )}

          {step === "password" && (
            <form className="auth-form auth-page-form" onSubmit={handleReset}>
              <label htmlFor="new-password">New password</label>
              <PasswordField
                autoComplete="new-password"
                id="new-password"
                maxLength={72}
                minLength={8}
                onToggleVisibility={() => setShowPasswords((visible) => !visible)}
                placeholder="At least 8 characters"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                visible={showPasswords}
              />
              <label htmlFor="confirm-new-password">Confirm password</label>
              <PasswordField
                autoComplete="new-password"
                id="confirm-new-password"
                maxLength={72}
                minLength={8}
                placeholder="Re-enter your new password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                visible={showPasswords}
              />
              {error && <p className="auth-page-feedback is-error" role="alert">{error}</p>}
              <button className="button auth-submit" disabled={isSubmitting} type="submit">
                {isSubmitting ? "Updating..." : "Update password"}
              </button>
            </form>
          )}

          {message && <p className="auth-page-feedback" role="status">{message}</p>}
          {step === "complete" && (
            <Link className="auth-page-continue" href="/login">Return to login</Link>
          )}
          {step !== "complete" && (
            <p className="auth-page-footnote">
              Need to start again? <Link href="/forgot-password">Request another reset</Link>
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
