import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/AuthCard";
import { supabaseFromCookies } from "@/lib/supabase";

export const metadata: Metadata = { title: "Reset password" };

/** Runs when the person clicks the button. It checks the link once and logs them in. */
async function confirm(form: FormData) {
  "use server";
  const tokenHash = String(form.get("token_hash") ?? "");
  const code = String(form.get("code") ?? "");
  const db = await supabaseFromCookies();
  // token_hash: our email template, works on any device. code: Supabase's default link, same browser only.
  const { error } = tokenHash
    ? await db.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" })
    : code ? await db.auth.exchangeCodeForSession(code) : { error: new Error("No token") };
  redirect(error ? "/forgot-password?expired=1" : "/reset-password");
}

/**
 * Opening the link does nothing by itself. Some email services open every link to check it,
 * and that would use up the link before the person clicks it. So we wait for a click.
 */
export default async function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  const { token_hash, code } = await searchParams;
  const tokenHash = typeof token_hash === "string" ? token_hash : "";
  const pkceCode = typeof code === "string" ? code : "";
  if (!tokenHash && !pkceCode) {
    return (
      <AuthCard title="Reset password" intro="This link is not complete. Copy the whole link from the email, or ask for a new one.">
        <Link className="btn btn-primary w-full" href="/forgot-password">Ask for a new link</Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Reset password" intro="Click the button to choose a new password.">
      <form action={confirm}>
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="code" value={pkceCode} />
        <button className="btn btn-primary w-full">Continue</button>
      </form>
    </AuthCard>
  );
}
