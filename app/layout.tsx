import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SevenX Finance — Business Overview",
  description: "SevenX Labs · Income, expenses, profit, runway & receivables",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/apple-icon.png",
  },
};

/**
 * Applies the saved theme before first paint. See settings-context.tsx.
 * The client portal is light only.
 */
const APPEARANCE_SCRIPT = `if(!/^\\/portal(\\/|$)/.test(location.pathname))try{var a=JSON.parse(localStorage.getItem("sx-appearance"))||["system","emerald",false],r=document.documentElement;if(a[0]==="dark"||(a[0]==="system"&&matchMedia("(prefers-color-scheme: dark)").matches))r.classList.add("dark");r.dataset.accent=a[1];if(a[2])r.setAttribute("data-compact","")}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body className="dashboard-canvas min-h-full font-sans text-zinc-950 antialiased">
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
