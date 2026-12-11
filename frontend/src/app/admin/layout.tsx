import { Suspense, type ReactNode } from "react";
import { AuthProvider } from "@/components/auth/AuthProvider";
import "./admin.css";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <Suspense fallback={<main className="admin-loading"><span>Loading your workspace…</span></main>}>
        {children}
      </Suspense>
    </AuthProvider>
  );
}