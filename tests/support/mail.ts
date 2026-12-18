import { expect } from "@playwright/test";
import { env } from "./env";

// Local Supabase does not send emails. It keeps them in Mailpit, which has a small web API.
function inbox(): string {
  if (!env.mailpitUrl) throw new Error("TEST_MAILPIT_URL is missing. Run: npm run db:start, then npm run env:local");
  return env.mailpitUrl;
}
const search = (to: string) => `${inbox()}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`;

export type Email = { subject: string; html: string; text: string };

export async function countEmails(to: string): Promise<number> {
  const res = await fetch(search(to));
  return (await res.json()).messages_count ?? 0;
}

/** Waits for the newest email to this address. */
export async function latestEmail(to: string): Promise<Email> {
  let id = "";
  await expect.poll(async () => {
    const res = await fetch(search(to));
    id = (await res.json()).messages?.[0]?.ID ?? "";
    return id;
  }, { message: `no email for ${to}`, timeout: 10_000 }).not.toBe("");
  const mail = await (await fetch(`${inbox()}/api/v1/message/${id}`)).json();
  return { subject: mail.Subject, html: mail.HTML, text: mail.Text };
}

export async function deleteEmails(to: string) {
  if (env.mailpitUrl) await fetch(search(to), { method: "DELETE" });
}

/** The "Choose a new password" link in the email. */
export function resetLink(email: Email): string {
  const href = email.html.match(/href="([^"]*\/auth\/confirm\?[^"]+)"/)?.[1];
  if (!href) throw new Error(`No reset link in: ${email.html}`);
  return href.replaceAll("&amp;", "&");
}
