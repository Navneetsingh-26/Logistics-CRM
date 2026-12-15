import type { Locator, Page } from "@playwright/test";

export class LoginPage {
  readonly error: Locator;
  constructor(private page: Page) {
    this.error = page.getByRole("alert").filter({ hasText: /\S/ });
  }
  async open() { await this.page.goto("/login"); }
  async login(email: string, password: string) {
    await this.page.getByLabel("Email").fill(email);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Log in" }).click();
  }
}
