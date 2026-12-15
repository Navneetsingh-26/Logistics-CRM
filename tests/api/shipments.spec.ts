import { expect, test } from "../support/fixtures";
import { day } from "../support/data";

test("status moves step by step and every change is saved in the history @smoke", async ({ staffApi, data }) => {
  const shipment = await data.shipment();
  expect(shipment.status).toBe("booked");

  const url = `/api/shipments/${shipment.id}/status`;
  await staffApi.post(url, { data: { status: "picked_up", note: "Gate 4" } });
  await staffApi.post(url, { data: { status: "in_transit" } });
  const done = await (await staffApi.post(url, { data: { status: "delivered" } })).json();
  expect(done.status).toBe("delivered");
  expect(done.delivered_at).toBeTruthy();

  const { data: history } = await (await staffApi.get(`/api/shipments/${shipment.id}/history`)).json();
  expect(history.map((h: { status: string }) => h.status)).toEqual(["booked", "picked_up", "in_transit", "delivered"]);
  expect(history.map((h: { note: string | null }) => h.note)).toEqual([null, "Gate 4", null, null]);
});

test("a status cannot be skipped or reopened", async ({ staffApi, data }) => {
  const { id } = await data.shipment();
  const move = (status: string) => staffApi.post(`/api/shipments/${id}/status`, { data: { status } });
  expect((await move("delivered")).status()).toBe(409);
  expect((await move("flying")).status()).toBe(422);
  expect((await move("cancelled")).status()).toBe(200);
  expect((await move("booked")).status()).toBe(409);
});

test("status and tracking number cannot be changed with a normal edit", async ({ staffApi, data }) => {
  const { id } = await data.shipment();
  const res = await staffApi.patch(`/api/shipments/${id}`, { data: { status: "delivered", tracking_number: "TRK-X" } });
  expect(res.status()).toBe(422);
  expect(Object.keys((await res.json()).error.fields).sort()).toEqual(["status", "tracking_number"]);
});

test("delivery before pickup is refused on create and on edit", async ({ staffApi, data }) => {
  const customer = await data.customer();
  const create = await staffApi.post("/api/shipments", { data: data.shipmentValues(customer.id, { delivery_date: day(-3) }) });
  expect(create.status()).toBe(422);
  const { id } = await data.shipment({ customer_id: customer.id });
  const edit = await staffApi.patch(`/api/shipments/${id}`, { data: { delivery_date: day(-3) } });
  expect(edit.status()).toBe(422);
  expect((await edit.json()).error.fields).toHaveProperty("delivery_date");
});

test("wrong numbers and an unknown customer are refused", async ({ staffApi, data }) => {
  const bad = await staffApi.post("/api/shipments", { data: data.shipmentValues("not-an-id", { weight_kg: 0, price: "100" }) });
  expect(bad.status()).toBe(422);
  expect(Object.keys((await bad.json()).error.fields).sort()).toEqual(["customer_id", "price", "weight_kg"]);
  const unknown = await staffApi.post("/api/shipments", { data: data.shipmentValues(crypto.randomUUID()) });
  expect(unknown.status()).toBe(422);
});

test("driver and vehicle become busy on pickup and free after delivery", async ({ staffApi, data }) => {
  const [driver, vehicle] = [await data.driver(), await data.vehicle()];
  const { id } = await data.shipment({ driver_id: driver.id, vehicle_id: vehicle.id });
  const availability = async () => Promise.all([`drivers/${driver.id}`, `vehicles/${vehicle.id}`]
    .map(async (path) => (await (await staffApi.get(`/api/${path}`)).json()).availability));

  await data.setStatus(id, "picked_up");
  expect(await availability()).toEqual(["on_trip", "on_trip"]);
  await data.setStatus(id, "in_transit", "delivered");
  expect(await availability()).toEqual(["available", "available"]);
});

test("search finds shipments by customer name and filters by status", async ({ staffApi, data }) => {
  const shipment = await data.shipment();
  const find = async (status: string) => (await staffApi.get(`/api/shipments?q=${data.prefix}&status=${status}`)).json();
  expect((await find("booked")).data.map((s: { id: string }) => s.id)).toEqual([shipment.id]);
  expect((await find("delivered")).total).toBe(0);
});

test("dashboard numbers have the right shape", async ({ staffApi, data }) => {
  await data.shipment();
  const stats = await (await staffApi.get("/api/dashboard")).json();
  expect(Object.keys(stats.by_status).sort()).toEqual(["booked", "cancelled", "delivered", "in_transit", "picked_up"]);
  expect(stats.by_status.booked).toBeGreaterThanOrEqual(1);
  expect(stats.shipments_this_week).toBeGreaterThanOrEqual(1);
  expect(typeof stats.revenue_this_month).toBe("number");
});
