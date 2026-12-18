import { NextResponse } from "next/server";
import { ApiError, checkOrigin, publicApi, readJson, validate } from "@/lib/http";
import { forgotPasswordSchema } from "@/lib/schemas";
import { supabaseFromCookies } from "@/lib/supabase";

/** Always the same answer, so nobody can use this page to find out which emails have an account. */
const SENT = "If an account exists for this email, we have sent a link to reset the password.";

export const POST = publicApi(async ({ req }) => {
  checkOrigin(req);
  const { email } = validate(forgotPasswordSchema, await readJson(req));
  const db = await supabaseFromCookies();
  // The email link opens /auth/confirm on this site. Supabase only allows addresses in its Redirect URLs list.
  const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${req.nextUrl.origin}/auth/confirm` });
  if (error && !error.code) {
    // No code: Supabase was not reached, for example a wrong key. That is the same for every email.
    console.error("Password reset could not reach Supabase.", error.status, error.message);
    throw new ApiError(503, "reset_unavailable", "Password reset is not working right now. Please try again later.");
  }
  // Errors with a code, such as "too many emails", only happen for real accounts. Log them, but answer the same.
  if (error) console.error("Password reset email was not sent:", error.code);
  return NextResponse.json({ message: SENT });
});
