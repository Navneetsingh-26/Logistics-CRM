import { expect, type Locator, type Page } from "@playwright/test";

/** List, form and detail screens look the same for every table, so one page object covers them all. */
export class RecordPages {
  readonly rows: Locator;
  readonly alert: Locator;
  readonly heading: Locator;

  constructor(protected page: Page, readonly path: string) {
    this.rows = page.locator("tbody tr");
    this.alert = page.getByRole("main").getByRole("alert");
    this.heading = page.getByRole("heading", { level: 1 });
  }

  async openList() { await this.page.goto(`/${this.path}`); }
  async openNew() { await this.page.goto(`/${this.path}/new`); }
  async open(id: string) { await this.page.goto(`/${this.path}/${id}`); }

  async search(text: string) {
    await this.page.getByLabel("Search").fill(text);
    await this.page.getByRole("button", { name: "Apply" }).click();
    await this.page.waitForURL((url) => url.searchParams.get("q") === text);
  }

  /** Fills boxes by their label. Works for text boxes and for dropdowns. */
  async fill(values: Record<string, string>) {
    for (const [label, value] of Object.entries(values)) {
      const field = this.page.getByRole("main").getByLabel(label, { exact: false }).first();
      const isSelect = await field.evaluate((el) => el.tagName === "SELECT");
      if (isSelect) await field.selectOption({ label: value });
      else await field.fill(value);
    }
  }

  async save(button: string | RegExp = /^(Create|Save changes)$/) {
    await this.page.getByRole("button", { name: button }).click();
  }

  /** Waits for the detail page and returns the id from the address bar. */
  async savedId(): Promise<string> {
    await this.page.waitForURL(new RegExp(`/${this.path}/[0-9a-f-]{36}$`));
    return this.page.url().split("/").pop()!;
  }

  async startEdit() { await this.page.getByRole("link", { name: "Edit", exact: true }).click(); await this.page.waitForURL(/\/edit$/); }

  async delete() {
    await this.page.getByRole("button", { name: "Delete", exact: true }).click();
    await this.page.getByRole("dialog").getByRole("button", { name: "Yes, delete" }).click();
  }

  fieldError(message: string) { return this.page.getByRole("main").getByText(message, { exact: true }); }
  async expectDetail(text: string) { await expect(this.page.getByRole("main").getByText(text).first()).toBeVisible(); }
}
