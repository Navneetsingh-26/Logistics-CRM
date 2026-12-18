import { randomBytes } from "node:crypto";
import { expect, test } from "../support/fixtures";
import { countEmails, latestEmail, resetLink } from "../support/mail";
import { directDb } from "../support/supabase";

test.skip(Boolean(process.env.BASE_URL), "Needs the local email inbox");

const newPassword = () => `New-${randomBytes(8).toString("hex")}`;

test.describe("Forgot password", () => {
  test("every email gets the same answer, and only a real account gets an email @smoke", async ({ guestApi, freshLogin, baseURL }) => {
    const ask = (email: string) => guestApi.post("/api/auth/forgot-password", { data: { email } });
    const nobody = `nobody-${randomBytes(4).toString("hex")}@example.com`;
    const known = await ask(freshLogin.email.toUpperCase()); // capital letters work too
    const unknown = await ask(nobody);
    const again = await ask(freshLogin.email); // right away again: Supabase may refuse, but that must not show
    for (const res of [known, unknown, again]) expect(res.status()).toBe(200);
    expect(await unknown.json()).toEqual(await known.json());
    expect(await again.json()).toEqual(await known.json());

    const email = await latestEmail(freshLogin.email);
    expect(email.subject).toBe("Reset your Logistics CRM password");
    const link = new URL(resetLink(email));
    expect(link.origin).toBe(new URL(baseURL!).origin);
    expect(link.pathname).toBe("/auth/confirm");
    expect(link.searchParams.get("token_hash")).toMatch(/^\w{20,}$/);
    expect(await countEmails(nobody)).toBe(0);
  });

  test("a wrong email or a request from another website is refused", async ({ guestApi }) => {
    const bad = await guestApi.post("/api/auth/forgot-password", { data: { email: "not-an-email" } });
    expect(bad.status()).toBe(422);
    expect((await bad.json()).error.fields).toHaveProperty("email");
    const evil = await guestApi.post("/api/auth/forgot-password", { data: { email: "a@example.com" }, headers: { Origin: "https://evil.example" } });
    expect(evil.status()).toBe(403);
  });
});

test.describe("New password", () => {
  test("needs a login, at least 8 characters, and the same password twice", async ({ guestApi, staffApi }) => {
    const set = (api: typeof guestApi, password: string, confirm = password) => api.post("/api/auth/password", { data: { password, confirm } });
    expect((await set(guestApi, "Long-enough-1")).status()).toBe(401);
    const short = await set(staffApi, "short");
    expect(short.status()).toBe(422);
    expect((await short.json()).error.fields).toEqual({ password: "Use at least 8 characters" });
    const different = await set(staffApi, "Long-enough-1", "Long-enough-2");
    expect((await different.json()).error.fields).toEqual({ confirm: "The two passwords are not the same" });
  });

  test("the old password stops working and other devices are logged out", async ({ guestApi, freshLogin, playwright, baseURL }) => {
    const otherDevice = await directDb(freshLogin);
    expect((await guestApi.post("/api/auth/login", { data: { email: freshLogin.email, password: freshLogin.password } })).status()).toBe(200);
    const password = newPassword();
    const changed = await guestApi.post("/api/auth/password", { data: { password, confirm: password } });
    expect(changed.status(), await changed.text()).toBe(200);

    const { error } = await otherDevice.auth.refreshSession();
    expect(error, "the other device should be logged out").toBeTruthy();

    const fresh = await playwright.request.newContext({ baseURL });
    expect((await fresh.post("/api/auth/login", { data: { email: freshLogin.email, password: freshLogin.password } })).status()).toBe(401);
    expect((await fresh.post("/api/auth/login", { data: { email: freshLogin.email, password } })).status()).toBe(200);
    await fresh.dispose();

    const same = await guestApi.post("/api/auth/password", { data: { password, confirm: password } });
    expect((await same.json()).error.fields).toEqual({ password: "Choose a password that you have not used before" });
  });
});
