"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { House } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import AdminShell from "./AdminShell";

export default function AdminRoute({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, isLoadingUser } = useAuth();

  useEffect(() => {
    if (!isLoadingUser && user?.role !== "admin") {
      router.replace("/admin/login");
    }
  }, [isLoadingUser, router, user]);

  if (isLoadingUser || user?.role !== "admin") {
    return <main className="admin-loading"><span className="admin-loading-mark"><House aria-hidden="true" size={23} /></span><span>Loading your workspace…</span></main>;
  }
  return <AdminShell>{children}</AdminShell>;
}
