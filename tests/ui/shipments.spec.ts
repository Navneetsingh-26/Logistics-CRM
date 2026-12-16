import { day } from "../support/data";
import { expect, test } from "../support/ui";

test("book a shipment and deliver it @smoke", async ({ shipments, data }) => {
  const customer = await data.customer();
  const driver = await data.driver();
  await shipments.openNew();
  await shipments.fill({
    Customer: customer.company as string, Origin: "Pune", Destination: "Nagpur", "Pickup date": day(), "Delivery date": day(2),
    "Weight (kg)": "1500", "Price before GST": "22000", Driver: driver.name as string,
  });
  await shipments.save();
  await shipments.savedId();
  await expect(shipments.trackingNumber).toHaveText(/^TRK-[2-9A-HJ-NP-Z]{12}$/);
  await expect(shipments.status).toHaveText("Booked");

  await shipments.markAs("picked up", "Loaded at gate 4");
  await expect(shipments.status).toHaveText("Picked up");
  await shipments.markAs("in transit");
  await expect(shipments.status).toHaveText("In transit");
  await shipments.markAs("delivered");
  await expect(shipments.status).toHaveText("Delivered");
  await expect(shipments.history).toHaveCount(4);
  await expect(shipments.history.filter({ hasText: "Loaded at gate 4" })).toBeVisible();
});

test("delivery before pickup is refused", async ({ shipments, data }) => {
  const customer = await data.customer();
  await shipments.openNew();
  await shipments.fill({
    Customer: customer.company as string, Origin: "Pune", Destination: "Nagpur", "Pickup date": day(5), "Delivery date": day(1),
    "Weight (kg)": "10", "Price before GST": "100",
  });
  await shipments.save();
  await expect(shipments.fieldError("Delivery date cannot be before pickup date")).toBeVisible();
});

test("pickup before the planned date asks first", async ({ page, shipments, data }) => {
  const shipment = await data.shipment({ pickup_date: day(2), delivery_date: day(4) });
  await page.goto(`/shipments/${shipment.id}`);
  await shipments.markAs("picked up");
  await expect(page.getByText("Was it really picked up today?")).toBeVisible();
  await page.getByRole("button", { name: "Go back" }).click();
  await expect(shipments.status).toHaveText("Booked");
  await shipments.markAs("picked up");
  await page.getByRole("button", { name: "Yes, picked up early" }).click();
  await expect(shipments.status).toHaveText("Picked up");
});

test("the dashboard opens the filtered shipment list", async ({ page, data }) => {
  await data.shipment();
  await page.goto("/");
  await page.getByRole("region", { name: "Shipments by status" }).getByRole("link", { name: "Booked" }).click();
  await expect(page).toHaveURL("/shipments?status=booked");
  await expect(page.getByLabel("Status")).toHaveValue("booked");
});
