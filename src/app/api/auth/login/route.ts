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
  // Same message for a wrong email and a wrong password, so nobody can test which emails exist.
  if (error) throw new ApiError(401, "invalid_login", "Wrong email or password");
  return NextResponse.json({ user: await loadUser(db) });
});
