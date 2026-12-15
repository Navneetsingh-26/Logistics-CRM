import { BROKEN_URL } from "../support/broken-server";
import { expect, test } from "../support/fixtures";
import { directDb } from "../support/supabase";
import { testUsers } from "../support/users";

test.describe("Login", () => {
  test("correct email and password logs in @smoke", async ({ guestApi }) => {
    const { email, password } = testUsers().staff;
    const res = await guestApi.post("/api/auth/login", { data: { email, password } });
    expect(res.status()).toBe(200);
    expect((await res.json()).user).toMatchObject({ email, role: "staff" });

    const cookie = res.headersArray().find((h) => h.name.toLowerCase() === "set-cookie");
    expect(cookie?.value.toLowerCase()).toContain("httponly");
    expect(await res.text()).not.toContain("access_token");
  });

  test("wrong password and unknown email give the same answer", async ({ guestApi }) => {
    const { email } = testUsers().staff;
    const wrong = await guestApi.post("/api/auth/login", { data: { email, password: "not-the-password" } });
    const unknown = await guestApi.post("/api/auth/login", { data: { email: "nobody@example.com", password: "not-the-password" } });
    expect(wrong.status()).toBe(401);
    expect(unknown.status()).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  test("a Supabase connection problem is not reported as a wrong password", async ({ guestApi }) => {
    test.skip(Boolean(process.env.BASE_URL), "Needs the second server from playwright.config.ts");
    const { email, password } = testUsers().staff;
    const res = await guestApi.post(`${BROKEN_URL}/api/auth/login`, { data: { email, password } });
    expect(res.status()).toBe(503);
    expect((await res.json()).error.code).toBe("login_unavailable");
  });

  test("missing fields give 422", async ({ guestApi }) => {
    const res = await guestApi.post("/api/auth/login", { data: { email: "not-an-email" } });
    expect(res.status()).toBe(422);
    expect(Object.keys((await res.json()).error.fields)).toEqual(["email", "password"]);
  });

  test("a Bearer token works in place of the cookie", async ({ guestApi }) => {
    const db = await directDb(testUsers().staff);
    const token = (await db.auth.getSession()).data.session!.access_token;
    const good = await guestApi.get("/api/customers", { headers: { Authorization: `Bearer ${token}` } });
    expect(good.status()).toBe(200);
    const bad = await guestApi.get("/api/customers", { headers: { Authorization: `Bearer ${token.slice(0, -8)}AAAAAAAA` } });
    expect(bad.status()).toBe(401);
  });

  test("a cookie request sent from another website is blocked", async ({ staffApi }) => {
    const res = await staffApi.post("/api/customers", { data: {}, headers: { Origin: "https://evil.example" } });
    expect(res.status()).toBe(403);
    expect((await res.json()).error.code).toBe("bad_origin");
  });
});
