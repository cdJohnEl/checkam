import type { Metadata, Viewport } from "next";
import "./globals.css";
import { RegisterSW } from "@/components/RegisterSW";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "CheckAm: check any message for scams",
  description:
    "Paste a message or add a screenshot of a credit alert, text or chat. CheckAm tells you if it's a scam, in English or Pidgin.",
  applicationName: "CheckAm",
  appleWebApp: { capable: true, title: "CheckAm", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  openGraph: {
    title: "CheckAm",
    description: "Banks guard the money you send. CheckAm checks what you receive.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#1e2a78",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
