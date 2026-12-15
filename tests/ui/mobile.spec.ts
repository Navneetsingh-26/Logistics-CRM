import { devices } from "@playwright/test";
import { PNG, upload } from "../support/files";
import { expect, test } from "../support/ui";
import { storageFile, testUsers } from "../support/users";

const { viewport, userAgent, isMobile, hasTouch, deviceScaleFactor } = devices["Pixel 7"];
test.use({ viewport, userAgent, isMobile, hasTouch, deviceScaleFactor });

test.describe("driver", () => {
  test.use({ storageState: storageFile("driver") });

  test("sees a trip, delivers it and uploads proof @smoke", async ({ page, data }) => {
    const shipment = await data.shipment({ driver_id: testUsers().driver.driverId });
    await page.goto("/");
    await expect(page).toHaveURL("/driver"); // drivers never see the office pages
    const trip = page.getByRole("listitem", { name: shipment.tracking_number });
    await expect(trip).not.toContainText("₹");
    await expect(trip.getByRole("button", { name: "Cancel shipment" })).toHaveCount(0);
    for (const step of ["picked up", "in transit", "delivered"]) await trip.getByRole("button", { name: `Mark as ${step}` }).click();
    await expect(trip.getByText("Delivered", { exact: true })).toBeVisible();
    await trip.getByLabel("Proof of delivery").setInputFiles(upload("proof.png", PNG, "image/png"));
    await trip.getByRole("button", { name: "Upload" }).click();
    await expect(trip.getByText("Proof of delivery saved (1)")).toBeVisible();
  });
});

test("no page scrolls sideways on a phone", async ({ page, data }) => {
  const shipment = await data.shipment({ origin: "Thiruvananthapuram", destination: "Visakhapatnam" });
  await data.expense(shipment.id);
  const paths = ["/", "/customers", "/leads", "/leads/board", "/quotes", "/shipments", `/shipments/${shipment.id}`, "/shipments/new", "/invoices",
    "/drivers", "/vehicles", "/rates", "/reminders", "/reports", "/users", "/settings", "/import/customers", `/track/${shipment.tracking_number}`];
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole("main")).toBeVisible();
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, path).toBeLessThanOrEqual(0);
  }
});

test("the menu opens on a phone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "Invoices" }).click();
  await expect(page).toHaveURL("/invoices");
});
