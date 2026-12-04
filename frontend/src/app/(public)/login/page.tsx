"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import { useAuth } from "@/components/auth/AuthProvider";
import type { AuthUser } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();

  function handleLoginSuccess(user: AuthUser) {
    setUser(user);
    router.replace(user.role === "admin" ? "/admin/dashboard" : "/user/dashboard");
  }

  return (
    <main className="auth-page">
      <div className="auth-page-inner">
        <Link className="auth-page-back" href="/">Back to ServiceHub</Link>
        <section className="auth-page-card">
          <span className="auth-page-eyebrow">WELCOME BACK</span>
          <h1>Sign in to ServiceHub</h1>
          <p>Access your account to manage your bookings and profile.</p>
          <LoginForm onSuccess={handleLoginSuccess} />
        </section>
      </div>
    </main>
  );
}
