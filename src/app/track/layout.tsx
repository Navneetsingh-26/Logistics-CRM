import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Track a shipment", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function TrackLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="bg-ink-900 px-5 py-4 text-white"><Link href="/track" className="text-lg font-semibold">Track a shipment</Link></header>
      <main className="mx-auto max-w-xl p-4 sm:py-10">{children}</main>
    </>
  );
}
