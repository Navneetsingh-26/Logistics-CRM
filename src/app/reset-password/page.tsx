import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/AuthCard";
import { getPageUser } from "@/lib/auth";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "New password" };

export default async function ResetPasswordPage() {
  const { user } = await getPageUser();
  if (!user) {
    return (
      <AuthCard title="New password" intro="This link has expired or was already used.">
        <Link className="btn btn-primary w-full" href="/forgot-password">Ask for a new link</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="New password" intro={`Choose a new password for ${user.email}. Use at least 8 characters.`}>
      <NewPasswordForm />
    </AuthCard>
  );
}
