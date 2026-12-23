import type { Metadata } from "next";
import { PasskeySetup } from "@/components/auth/passkey-setup";

export const metadata: Metadata = { title: "Set up passkey · SevenX Finance" };

export default function SetupPasskeyPage() {
  return <PasskeySetup />;
}
