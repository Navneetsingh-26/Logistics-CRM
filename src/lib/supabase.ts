import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

// These are read on the server only, so no key ever reaches the browser.
// We use the *publishable* key: the database still applies RLS to every query.
// The app never needs the secret (service-role) key.
export function supabaseEnv() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are missing. Run `npm run env:local` or see .env.example.");
  }
  return { url, key };
}

// httpOnly: JavaScript in the page cannot read the login cookie.
export const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  secure: process.env.VERCEL === "1" || process.env.COOKIE_SECURE === "true",
};

/** Client that acts as the person whose login cookie came with the request. */
export async function supabaseFromCookies(): Promise<SupabaseClient> {
  // cookies() must come first: it tells Next.js to build this page for each visitor,
  // so "next build" works without any keys.
  const store = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Pages cannot set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}

/** Client for API callers that send "Authorization: Bearer <token>". */
export function supabaseFromToken(token: string): SupabaseClient {
  const { url, key } = supabaseEnv();
  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Client with no login at all. Used for public tracking. */
export function supabaseAnonymous(): SupabaseClient {
  const { url, key } = supabaseEnv();
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
