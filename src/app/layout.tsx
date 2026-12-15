import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

const body = IBM_Plex_Sans({ variable: "--font-body", subsets: ["latin"], weight: ["400", "500", "600"] });
const code = IBM_Plex_Mono({ variable: "--font-code", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "Logistics CRM", template: "%s | Logistics CRM" },
  appleWebApp: { capable: true, title: "Logistics CRM" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-180.png" },
  description: "Customers, quotes, shipments and invoices in one place.",
};

export const viewport: Viewport = { themeColor: "#14251f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${code.variable}`}>
      <body className="min-h-dvh">{children}<ServiceWorker /></body>
    </html>
  );
}
