import type { Metadata } from "next";
import type { ReactNode } from "react";

// Generic on purpose: link previews must not show a client's name
export const metadata: Metadata = {
  title: "Client Portal · SevenX Labs",
  description: "Your project dashboard",
  robots: { index: false, follow: false },
  // The address names the client, so never send it to another site
  referrer: "no-referrer",
};

/** Light only: the root layout skips the dashboard's theme under /portal. */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#FAFAFA] text-[14px] text-[#111111]">
      {children}
    </div>
  );
}
