import { randomBytes } from "node:crypto";
import type { Page } from "@playwright/test";
import { env } from "../support/env";
import { latestEmail, resetLink } from "../support/mail";
import { expect, test } from "../support/ui";

test.skip(Boolean(process.env.BASE_URL), "Needs the local email inbox");
test.use({ storageState: { cookies: [], origins: [] } }); // start logged out

test("forgot password: email link, new password, log in again @smoke", async ({ page, loginPage, freshLogin }) => {
  await loginPage.open();
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page).toHaveURL("/forgot-password");
  await page.getByLabel("Email").fill(freshLogin.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toContainText("If an account exists for this email");

  const link = resetLink(await latestEmail(freshLogin.email));
  await page.goto(link);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/reset-password");
  const password = `New-${randomBytes(8).toString("hex")}`;
  await page.getByLabel("New password", { exact: true }).fill(password);
  await page.getByLabel("New password again").fill(password);
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByRole("status")).toContainText("Your password has been changed");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await loginPage.login(freshLogin.email, freshLogin.password);
  await expect(loginPage.error).toHaveText("Wrong email or password");
  await loginPage.login(freshLogin.email, password);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

  // The link works only once.
  await page.goto(link);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/forgot-password?expired=1");
  // Next.js adds its own hidden "alert" for screen readers, so look for ours by its text.
  await expect(page.getByRole("alert").filter({ hasText: "expired" })).toHaveText("This link has expired or was already used. Ask for a new one below.");
});

// Supabase's own email template, used when the template cannot be changed (free plan, built-in email).
// Its link goes to Supabase first, which sends the browser back to /auth/confirm with a one-time code.
// The code only works in the browser that asked for the email.
async function defaultLink(page: Page, email: string) {
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  const ours = new URL(resetLink(await latestEmail(email)));
  return `${env.supabaseUrl}/auth/v1/verify?${new URLSearchParams({
    token: ours.searchParams.get("token_hash")!, type: "recovery", redirect_to: `${ours.origin}${ours.pathname}`,
  })}`;
}

test("Supabase's default link works in the same browser", async ({ page, freshLogin }) => {
  await page.goto(await defaultLink(page, freshLogin.email));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/reset-password");
  await expect(page.getByText(`Choose a new password for ${freshLogin.email}`)).toBeVisible();
});

test("Supabase's default link does not work in another browser", async ({ page, browser, freshLogin }) => {
  const link = await defaultLink(page, freshLogin.email);
  const other = await browser.newPage({ storageState: { cookies: [], origins: [] } });
  await other.goto(link);
  await expect(other).toHaveURL(/\/auth\/confirm\?code=/);
  await other.getByRole("button", { name: "Continue" }).click();
  await expect(other).toHaveURL("/forgot-password?expired=1");
  await other.close();
});

test("broken links and old pages ask for a new link", async ({ page }) => {
  await page.goto("/auth/confirm");
  await expect(page.getByText("This link is not complete")).toBeVisible();
  await page.goto("/auth/confirm?token_hash=made-up&type=recovery");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/forgot-password?expired=1");
  await page.goto("/reset-password");
  await expect(page.getByText("This link has expired or was already used.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Ask for a new link" })).toHaveAttribute("href", "/forgot-password");
});

test.describe("logged in", () => {
  test.use({ storageState: "tests/.auth/staff.json" });
  test("the two passwords must be the same", async ({ page }) => {
    await page.goto("/reset-password");
    await page.getByLabel("New password", { exact: true }).fill("Long-enough-1");
    await page.getByLabel("New password again").fill("Long-enough-2");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("The two passwords are not the same")).toBeVisible();
  });
});
