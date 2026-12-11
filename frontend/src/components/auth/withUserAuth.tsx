"use client";

import type { ComponentType } from "react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";

export function withUserAuth(Page: ComponentType) {
  function AuthenticatedPage() {
    const router = useRouter();
    const { user, isLoadingUser } = useAuth();

    useEffect(() => {
      if (!isLoadingUser && user?.role !== "user") router.replace("/");
    }, [isLoadingUser, router, user]);

    if (isLoadingUser || user?.role !== "user") {
      return (
        <main className="dashboard-session-check" aria-live="polite">
          <span className="dashboard-session-spinner" aria-hidden="true" />
          <p>Checking your account...</p>
        </main>
      );
    }

    return <Page />;
  }

  return AuthenticatedPage;
}
