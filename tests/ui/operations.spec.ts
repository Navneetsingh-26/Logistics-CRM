import { expect, test } from "../support/ui";
import { PDF, upload } from "../support/files";

test("documents, expenses and profit on a shipment", async ({ page, shipments, data }) => {
  const shipment = await data.shipment({ price: 10_000 });
  await shipments.open(shipment.id);

  const documents = page.getByRole("region", { name: "Documents" });
  await documents.getByLabel("Document type").selectOption({ label: "E-way bill" });
  await documents.getByLabel(/^File/).setInputFiles(upload("eway.pdf", PDF, "application/pdf"));
  await documents.getByRole("button", { name: "Upload" }).click();
  await expect(documents.getByRole("link", { name: "eway.pdf" })).toBeVisible();

  const money = page.getByRole("region", { name: "Expenses and profit" });
  await money.getByText("Add an expense").click();
  for (const [category, amount, profit] of [["Fuel", "2500", "₹7,500.00"], ["Toll", "500", "₹7,000.00"]]) {
    await money.getByLabel("Category").selectOption({ label: category });
    await money.getByLabel("Amount").fill(amount);
    await money.getByRole("button", { name: "Add expense" }).click();
    await expect(page.getByTestId("profit")).toHaveText(profit);
  }
});

test("rate calculator fills a new quote", async ({ page }) => {
  await page.goto("/rates");
  await page.getByLabel("Vehicle type").selectOption({ label: "Trailer" });
  await page.getByLabel("Distance (km)").fill("700");
  await page.getByLabel("Weight (kg)").fill("18000");
  await page.getByRole("button", { name: "Calculate" }).click();
  await expect(page.getByTestId("rate-price")).toHaveText(/^₹[\d,]+\.\d\d$/);
  await page.getByRole("link", { name: "Use in a new quote" }).click();
  await expect(page.getByLabel("Vehicle type")).toHaveValue("trailer");
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("18000");
  await expect(page.getByLabel("Price before GST")).not.toHaveValue("");
});

test("import a file and see the mistakes by row", async ({ page, data }) => {
  await page.goto("/import/drivers");
  const pick = (text: string) => page.getByLabel(/CSV or Excel/).setInputFiles(upload("drivers.csv", Buffer.from(text), "text/csv"));
  await pick(`Name,Phone\n${data.prefix} A,123`);
  await page.getByRole("button", { name: "Import" }).click();
  await expect(page.getByText("Row 2, Phone: Enter a phone number with 10 to 14 digits")).toBeVisible();
  await pick(`Name,Phone\n${data.prefix} A,9876543210\n${data.prefix} B,9876543211`);
  await page.getByRole("button", { name: "Import" }).click();
  await expect(page.getByRole("status")).toHaveText("2 drivers imported");
});

test("the users page does not let an admin change their own role", async ({ page }) => {
  await page.goto("/users");
  await expect(page.getByText("you cannot change your own role")).toBeVisible();
});

test("reports and reminders open", async ({ page, data }) => {
  const driver = await data.driver({ license_expiry: "2020-01-01" });
  await page.goto("/reminders");
  await expect(page.getByRole("row").filter({ hasText: driver.name as string })).toContainText("Expired");
  await page.goto("/reports");
  for (const name of ["Top customers", "Revenue by route", "Late deliveries"]) await expect(page.getByRole("region", { name })).toBeVisible();
});
