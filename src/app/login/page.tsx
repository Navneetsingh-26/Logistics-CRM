import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/AuthCard";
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
    <AuthCard title="Logistics CRM" intro="Log in with your work email.">
      <LoginForm next={safe} />
      <p className="mt-4 text-sm"><Link className="link" href="/forgot-password">Forgot password?</Link></p>
      <p className="mt-5 text-sm text-ink-600">Waiting for a delivery? <Link className="link" href="/track">Track a shipment</Link></p>
    </AuthCard>
  );
}
