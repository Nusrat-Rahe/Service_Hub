import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth/AuthProvider";
import HubBot from "@/components/chatbot/HubBot";

export default function UserLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <HubBot />
    </AuthProvider>
  );
}