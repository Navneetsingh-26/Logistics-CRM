import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Start Supabase, then run: npm run env:local`);
  return value;
}

export const env = {
  supabaseUrl: required("SUPABASE_URL"),
  publishableKey: required("SUPABASE_PUBLISHABLE_KEY"),
  secretKey: required("TEST_SUPABASE_SECRET_KEY"),
  /** Local inbox. Only the password reset tests need it. */
  mailpitUrl: process.env.TEST_MAILPIT_URL,
};

// Safety: tests create and delete data, so they must never touch your live database by accident.
const host = new URL(env.supabaseUrl).hostname;
if (!["localhost", "127.0.0.1"].includes(host) && process.env.ALLOW_REMOTE_TEST_DB !== "yes") {
  throw new Error(`Tests refuse to run against ${host}. Use a local Supabase, or set ALLOW_REMOTE_TEST_DB=yes for a test-only project.`);
}
