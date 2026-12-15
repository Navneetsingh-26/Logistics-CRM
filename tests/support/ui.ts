import { LoginPage } from "../pages/LoginPage";
import { RecordPages } from "../pages/RecordPages";
import { ShipmentPage } from "../pages/ShipmentPage";
import { test as base } from "./fixtures";
import { storageFile } from "./users";

type Pages = {
  loginPage: LoginPage;
  customers: RecordPages;
  shipments: ShipmentPage;
  leads: RecordPages;
  quotes: RecordPages;
  invoices: RecordPages;
};

/** UI tests start logged in as admin. Use test.use({ storageState: ... }) to change that. */
export const test = base.extend<Pages>({
  storageState: async ({}, use) => { await use(storageFile("admin")); },
  loginPage: async ({ page }, use) => { await use(new LoginPage(page)); },
  customers: async ({ page }, use) => { await use(new RecordPages(page, "customers")); },
  shipments: async ({ page }, use) => { await use(new ShipmentPage(page)); },
  leads: async ({ page }, use) => { await use(new RecordPages(page, "leads")); },
  quotes: async ({ page }, use) => { await use(new RecordPages(page, "quotes")); },
  invoices: async ({ page }, use) => { await use(new RecordPages(page, "invoices")); },
});

export { expect } from "@playwright/test";
