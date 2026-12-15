import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseFromCookies } from "./supabase";
import type { Role } from "./constants";

export type AppUser = { id: string; email: string; name: string; role: Role };

/** Checks the login token, then reads the role from the database (never from the token). */
export async function loadUser(db: SupabaseClient, token?: string): Promise<AppUser | null> {
  const { data, error } = await db.auth.getClaims(token);
  if (error || !data) return null;
  const { data: profile } = await db
    .from("profiles")
    .select("id, email, full_name, role")
    .eq("id", data.claims.sub)
    .maybeSingle();
  if (!profile) return null;
  return { id: profile.id, email: profile.email, name: profile.full_name || profile.email, role: profile.role };
}

// cache() = run once per page request, even if the layout and page both ask.
export const getPageUser = cache(async () => {
  const db = await supabaseFromCookies();
  return { db, user: await loadUser(db) };
});

/** Use at the top of every office page. Sends other people where they belong. */
export async function requireStaff() {
  const { db, user } = await getPageUser();
  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/driver");
  if (user.role !== "staff" && user.role !== "admin") redirect("/no-access");
  return { db, user, isAdmin: user.role === "admin" };
}

export async function requireAdmin() {
  const session = await requireStaff();
  if (!session.isAdmin) redirect("/");
  return session;
}
