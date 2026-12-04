import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth/AuthProvider";

export default function UserLayout({ children }: { children: ReactNode }) {
  return <AuthProvider>{children}</AuthProvider>;
}