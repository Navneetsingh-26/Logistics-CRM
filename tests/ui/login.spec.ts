import { expect, test } from "../support/ui";
import { testUsers } from "../support/users";

test.use({ storageState: { cookies: [], origins: [] } }); // start logged out

test("log in, open a page and log out @smoke", async ({ page, loginPage }) => {
  const { email, password } = testUsers().staff;
  await page.goto("/customers");
  await expect(page).toHaveURL("/login?next=%2Fcustomers"); // sent to login, remembers the page
  await loginPage.login(email, password);
  await expect(page).toHaveURL("/customers");

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/customers");
  await expect(page).toHaveURL(/\/login/);
});

test("wrong password shows an error", async ({ page, loginPage }) => {
  await loginPage.open();
  await loginPage.login(testUsers().staff.email, "wrong-password");
  await expect(loginPage.error).toHaveText("Wrong email or password");
  await expect(page).toHaveURL("/login");
});

test("a link cannot send people to another website after login", async ({ page, loginPage }) => {
  const { email, password } = testUsers().staff;
  await page.goto("/login?next=//evil.example");
  await loginPage.login(email, password);
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test("a user without a role sees the waiting page", async ({ page, loginPage }) => {
  const { email, password } = testUsers().pending;
  await loginPage.open();
  await loginPage.login(email, password);
  await expect(page.getByRole("heading", { name: "Waiting for access" })).toBeVisible();
});
