import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Skips all access rules. Used only to prepare and clean up test data. */
export const superDb = createClient(env.supabaseUrl, env.secretKey, options);

/** Talks to Supabase directly, without our API. Used to prove that RLS works on its own. */
export async function directDb(login?: { email: string; password: string }): Promise<SupabaseClient> {
  const client = createClient(env.supabaseUrl, env.publishableKey, options);
  if (login) {
    const { error } = await client.auth.signInWithPassword(login);
    if (error) throw error;
  }
  return client;
}
