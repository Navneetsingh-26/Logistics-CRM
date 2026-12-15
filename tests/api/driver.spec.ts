import { expect, test } from "../support/fixtures";
import { PNG, upload } from "../support/files";
import { directDb } from "../support/supabase";
import { testUsers } from "../support/users";

test("a driver sees only their own trips, without the price @smoke", async ({ driverApi, data }) => {
  const customer = await data.customer();
  const mine = await data.shipment({ customer_id: customer.id, driver_id: testUsers().driver.driverId, notes: "OfficeSecret" });
  const other = await data.shipment({ customer_id: customer.id });
  const body = await (await driverApi.get("/api/driver/trips")).json();
  const trip = body.data.find((t: { id: string }) => t.id === mine.id);
  expect(trip).toMatchObject({ status: "booked", company: customer.company, proof_count: 0 });
  expect(trip).not.toHaveProperty("price");
  expect(JSON.stringify(body)).not.toContain("OfficeSecret");
  expect(body.data.map((t: { id: string }) => t.id)).not.toContain(other.id);
});

test("a driver updates the status and uploads proof of delivery", async ({ driverApi, staffApi, data }) => {
  const { id } = await data.shipment({ driver_id: testUsers().driver.driverId });
  const move = (status: string) => driverApi.post(`/api/driver/trips/${id}/status`, { data: { status } });
  expect((await move("delivered")).status()).toBe(409); // steps cannot be skipped
  expect((await move("cancelled")).status()).toBe(409); // only the office cancels
  for (const status of ["picked_up", "in_transit", "delivered"]) expect((await move(status)).status()).toBe(200);

  const proof = await driverApi.post(`/api/driver/trips/${id}/proof`, { multipart: { file: upload("signed.png", PNG) } });
  expect(proof.status(), await proof.text()).toBe(201);
  const { data: documents } = await (await staffApi.get(`/api/shipments/${id}/documents`)).json();
  expect(documents).toHaveLength(1);
  expect(documents[0]).toMatchObject({ kind: "pod", file_name: "signed.png" });
});

test("a driver cannot touch the trip of another driver", async ({ driverApi, data }) => {
  const { id } = await data.shipment();
  expect((await driverApi.post(`/api/driver/trips/${id}/status`, { data: { status: "picked_up" } })).status()).toBe(404);
  expect((await driverApi.post(`/api/driver/trips/${id}/proof`, { multipart: { file: upload("a.png", PNG) } })).status()).toBe(404);
});

test("the office cannot use the driver endpoints, and a driver cannot read tables directly", async ({ staffApi, guestApi, data }) => {
  await data.shipment({ driver_id: testUsers().driver.driverId });
  expect((await staffApi.get("/api/driver/trips")).status()).toBe(403);
  expect((await guestApi.get("/api/driver/trips")).status()).toBe(401);
  const db = await directDb(testUsers().driver);
  for (const table of ["shipments", "customers", "drivers", "vehicles", "invoices", "invoice_list", "expenses", "leads", "rate_cards"]) {
    expect((await db.from(table).select("*")).data, table).toEqual([]);
  }
});
