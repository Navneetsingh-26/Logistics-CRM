import { NextResponse } from "next/server";
import { ApiError, checkOrigin, publicApi, readJson, validate } from "@/lib/http";
import { loadUser } from "@/lib/auth";
import { loginSchema } from "@/lib/schemas";
import { supabaseFromCookies } from "@/lib/supabase";

export const POST = publicApi(async ({ req }) => {
  checkOrigin(req);
  const credentials = validate(loginSchema, await readJson(req));
  const db = await supabaseFromCookies();
  const { error } = await db.auth.signInWithPassword(credentials);
  if (error?.status === 429) throw new ApiError(429, "too_many_requests", "Too many tries. Please wait a few minutes.");
  // Supabase puts a code on real login errors. No code means it never checked the login:
  // a wrong key, a wrong URL, or Supabase is down.
  if (error && (!error.code || (error.status ?? 500) >= 500)) {
    console.error("Login could not reach Supabase. Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.", error.status, error.message);
    throw new ApiError(503, "login_unavailable", "Login is not working right now. The server cannot connect to Supabase, so your password was not checked.");
  }
  // Same message for a wrong email and a wrong password, so nobody can test which emails exist.
  if (error) throw new ApiError(401, "invalid_login", "Wrong email or password");
  return NextResponse.json({ user: await loadUser(db) });
});
