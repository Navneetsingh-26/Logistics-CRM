import { readFileSync } from "node:fs";
import { day } from "../support/data";
import { expect, test } from "../support/ui";

test("from lead to paid invoice @smoke", async ({ page, browser, leads, quotes, customers, shipments, invoices, data }) => {
  const company = `${data.prefix} Exports`;

  await test.step("add a lead", async () => {
    await leads.openNew();
    await leads.fill({ Company: company, "Contact person": "Neha Shah", Phone: "9876543210", "Next follow-up": day() });
    await leads.save();
    await leads.savedId();
    await expect(page.getByTestId("lead-stage")).toHaveText("New lead");
  });

  await test.step("the follow-up is in the reminders", async () => {
    await page.goto("/api/reminders");
    expect(await page.textContent("body")).toContain(company);
    await page.goBack();
  });

  await test.step("send a quote and get it accepted", async () => {
    await page.getByRole("link", { name: "New quote" }).click();
    await page.waitForURL(/\/quotes\/new/);
    await quotes.fill({
      Origin: "Surat", Destination: "Indore", "Vehicle type": "Truck", "Weight (kg)": "5000", "Price before GST": "30000",
      "Pickup date": day(1), "Delivery date": day(3),
    });
    await quotes.save();
    await quotes.savedId();
    await page.getByRole("button", { name: "Mark as sent" }).click();
    await expect(page.getByTestId("quote-status")).toHaveText("Sent");
    await page.getByRole("button", { name: "Customer accepted" }).click();
    await expect(page.getByTestId("quote-status")).toHaveText("Accepted");
  });

  let trackingNumber = "";
  let shipmentId = "";
  await test.step("convert the quote with one click and deliver", async () => {
    await page.getByRole("button", { name: "Convert to shipment" }).click();
    shipmentId = await shipments.savedId();
    trackingNumber = await shipments.trackingNumber.innerText();
    for (const status of ["picked up", "in transit", "delivered"]) {
      await shipments.markAs(status);
      // This quote has a pickup date in the future, so the app asks first.
      if (status === "picked up") await page.getByRole("button", { name: "Yes, picked up early" }).click();
      await expect(shipments.status).toHaveText(status, { ignoreCase: true });
    }
  });

  await test.step("a visitor without a login can track it", async () => {
    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const tab = await visitor.newPage();
    await tab.goto("/track");
    await tab.getByLabel("Tracking number").fill(trackingNumber);
    await tab.getByRole("button", { name: "Track" }).click();
    await expect(tab.getByText("Surat → Indore")).toBeVisible();
    await expect(tab.getByText("Delivered", { exact: true }).first()).toBeVisible();
    await expect(tab.locator("body")).not.toContainText(company);
    await visitor.close();
  });

  await test.step("the new customer needs a state for GST", async () => {
    await page.getByRole("link", { name: company }).click();
    await customers.savedId();
    await customers.startEdit();
    await customers.fill({ GSTIN: "24ABCDE1234F1Z5" });
    await customers.save();
    await customers.savedId();
    await customers.expectDetail("Gujarat (24)");
  });

  await test.step("invoice the shipment, download the PDF and mark it paid", async () => {
    await shipments.open(shipmentId);
    await page.getByRole("link", { name: "Create invoice" }).click();
    await page.waitForURL(/\/invoices\/new/);
    await invoices.save();
    await invoices.savedId();
    await expect(page.getByTestId("invoice-total")).toHaveText("₹35,400.00");

    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download PDF" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^INV-\d\d-\d\d-\d+\.pdf$/);
    expect(readFileSync(await file.path()).subarray(0, 5).toString()).toBe("%PDF-");

    await page.getByRole("button", { name: "Mark as paid" }).click();
    await expect(page.getByTestId("invoice-status")).toHaveText("Paid");
  });
});

test("the pipeline board shows a lead in its column", async ({ page, data }) => {
  const lead = await data.lead({ stage: "lost" });
  await page.goto("/leads/board");
  await expect(page.getByRole("region", { name: "Lost" }).getByText(lead.company as string)).toBeVisible();
  await expect(page.getByRole("region", { name: "New lead" }).getByText(lead.company as string)).toHaveCount(0);
});

test("tracking a wrong number shows a clear message", async ({ page }) => {
  await page.goto("/track");
  await page.getByLabel("Tracking number").fill("TRK-WRONG");
  await page.getByRole("button", { name: "Track" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("cannot find this tracking number");
});
