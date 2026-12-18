import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { ForgotForm } from "./ForgotForm";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const { expired } = await searchParams;
  return (
    <AuthCard title="Forgot password" intro="Enter the email you log in with. We will send you a link to choose a new password.">
      {expired && <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">This link has expired or was already used. Ask for a new one below.</p>}
      <ForgotForm />
      <p className="mt-5 text-sm"><Link className="link" href="/login">Back to log in</Link></p>
    </AuthCard>
  );
}
