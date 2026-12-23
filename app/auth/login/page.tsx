import type { Metadata } from "next";
import { LoginPanel } from "@/components/auth/login-panel";

export const metadata: Metadata = { title: "Sign in · SevenX Finance" };

export default function LoginPage() {
  return <LoginPanel />;
}
