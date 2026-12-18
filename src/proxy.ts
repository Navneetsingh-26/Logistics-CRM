import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { cookieOptions, supabaseEnv } from "@/lib/supabase";

// Pages anyone may open without logging in.
const PUBLIC = [/^\/login$/, /^\/track(\/|$)/, /^\/forgot-password$/, /^\/auth\/confirm$/, /^\/reset-password$/];

/**
 * Runs before every request. It refreshes the login cookie when it is about to
 * expire, and sends visitors without a login to /login.
 * The real security checks are in the API, the pages and the database.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;

  // API routes answer 401 themselves.
  if (data || path.startsWith("/api/") || PUBLIC.some((p) => p.test(path))) return response;

  const login = new URL("/login", request.url);
  if (path !== "/") login.searchParams.set("next", path);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|sw.js|offline.html|manifest.webmanifest|.*\\.svg$).*)"],
};
