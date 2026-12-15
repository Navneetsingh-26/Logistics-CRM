import { expect, test } from "../support/ui";
import { storageFile } from "../support/users";

test("create, search, edit and delete a customer @smoke", async ({ page, customers, data }) => {
  const company = `${data.prefix} Traders`;

  await customers.openNew();
  await customers.fill({ Company: company, "Contact person": "Asha Rao", Phone: "+91 98765 43210", Email: "asha@example.com" });
  await customers.save();
  await customers.savedId();
  await expect(customers.heading).toHaveText(company);

  await customers.openList();
  await customers.search(data.prefix);
  await expect(customers.rows).toHaveCount(1);
  await customers.rows.getByRole("link", { name: company }).click();

  await customers.startEdit();
  await customers.fill({ "Contact person": "Kiran Rao" });
  await customers.save();
  await customers.savedId();
  await customers.expectDetail("Kiran Rao");

  await customers.delete();
  await expect(page).toHaveURL("/customers");
  await customers.search(data.prefix);
  await expect(page.getByText("Nothing matches your search")).toBeVisible();
});

test("the form explains what is wrong", async ({ page, customers }) => {
  await customers.openNew();
  await customers.fill({ Company: "A", Phone: "123", Email: "nope" });
  await customers.save();
  await expect(customers.fieldError("Company must have at least 2 characters")).toBeVisible();
  await expect(customers.fieldError("Contact person must have at least 2 characters").or(customers.fieldError("Contact person is required"))).toBeVisible();
  await expect(customers.fieldError("Enter a phone number with 10 to 14 digits")).toBeVisible();
  await expect(customers.fieldError("Enter a valid email address")).toBeVisible();
  await expect(page.getByLabel("Company")).toBeFocused();
});

test("a customer with shipments cannot be deleted", async ({ page, customers, data }) => {
  const customer = await data.customer();
  await data.shipment({ customer_id: customer.id });
  await customers.open(customer.id);
  await customers.delete();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("used by other records");
});

test.describe("as staff", () => {
  test.use({ storageState: storageFile("staff") });
  test("there is no delete button", async ({ page, customers, data }) => {
    await customers.open((await data.customer()).id);
    await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
  });
});
