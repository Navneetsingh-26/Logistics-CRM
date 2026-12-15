import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getPageUser } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { user } = await getPageUser();
  if (user) redirect("/");
  const { next } = await searchParams;
  // Only allow paths on this site, so a link cannot send people to another website after login.
  const safe = typeof next === "string" && /^\/(?![/\\])/.test(next) ? next : "/";
  return (
    <main className="grid min-h-dvh place-items-center bg-ink-900 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-7">
        <h1>Logistics CRM</h1>
        <p className="mt-1 mb-6 text-sm text-ink-600">Log in with your work email.</p>
        <LoginForm next={safe} />
        <p className="mt-5 text-sm text-ink-600">Waiting for a delivery? <Link className="link" href="/track">Track a shipment</Link></p>
      </div>
    </main>
  );
}
