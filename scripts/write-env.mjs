// Reads the URL and keys of the local Supabase and writes them to .env.local.
// These are throw-away keys for your own machine. .env.local is never committed.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const out = execFileSync("npx", ["supabase", "status", "--env", "--output-format", "text"], { encoding: "utf8" });
const status = Object.fromEntries([...out.matchAll(/^([A-Z0-9_]+)="?(.*?)"?$/gm)].map((m) => [m[1], m[2]]));
if (!status.API_URL) throw new Error("Local Supabase is not running. Start it with: npm run db:start");

const values = {
  SUPABASE_URL: status.API_URL,
  SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  // Used by the tests only (to create and remove test users). The app never reads it.
  TEST_SUPABASE_SECRET_KEY: status.SERVICE_ROLE_KEY ?? status.SECRET_KEY,
  // Local inbox that catches the emails, so tests can open the password reset link.
  TEST_MAILPIT_URL: status.MAILPIT_URL ?? status.INBUCKET_URL,
};

// Keep any other line that is already in the file.
const old = existsSync(".env.local") ? readFileSync(".env.local", "utf8").split("\n") : [];
const kept = old.filter((line) => line.trim() && !Object.keys(values).some((k) => line.startsWith(`${k}=`)));
writeFileSync(".env.local", [...kept, ...Object.entries(values).map(([k, v]) => `${k}=${v}`)].join("\n") + "\n");
console.log("Wrote .env.local");
