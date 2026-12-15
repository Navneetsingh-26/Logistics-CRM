import { expect, test } from "../support/fixtures";
import { day } from "../support/data";
import { superDb } from "../support/supabase";

test("expenses: create, edit and list for one shipment", async ({ staffApi, data }) => {
  const { id } = await data.shipment();
  const expense = await data.expense(id, { amount: 1200.5 });
  const edited = await staffApi.patch(`/api/expenses/${expense.id}`, { data: { amount: 1300 } });
  expect((await edited.json()).amount).toBe(1300);
  expect((await (await staffApi.get(`/api/expenses?shipment_id=${id}`)).json()).total).toBe(1);
  expect((await staffApi.post("/api/expenses", { data: { shipment_id: id, category: "fuel", amount: -5, spent_on: day() } })).status()).toBe(422);
});

test("rate calculator: base + distance + weight, with a minimum @smoke", async ({ staffApi }) => {
  const { data: cards } = await (await staffApi.get("/api/rates")).json();
  const truck = cards.find((c: { id: string }) => c.id === "truck");
  const calculate = async (distance_km: number, weight_kg: number) =>
    (await staffApi.post("/api/rates/calculate", { data: { vehicle_type: "truck", distance_km, weight_kg } })).json();

  const long = await calculate(1000, 5000);
  expect(long.price).toBeCloseTo(truck.base_fare + truck.per_km * 1000 + truck.per_kg * 5000, 2);
  expect(long.minimum_used).toBe(false);
  expect(await calculate(1, 1)).toMatchObject({ price: truck.minimum_price, minimum_used: true });

  const bad = await staffApi.post("/api/rates/calculate", { data: { vehicle_type: "truck", distance_km: 0 } });
  expect(bad.status()).toBe(422);
  expect(Object.keys((await bad.json()).error.fields)).toEqual(["distance_km", "weight_kg"]);
});

test("only an admin can change rates", async ({ staffApi, adminApi }) => {
  const { data: cards } = await (await adminApi.get("/api/rates")).json();
  const { id, per_km } = cards[0];
  expect((await staffApi.patch(`/api/rates/${id}`, { data: { per_km: 1 } })).status()).toBe(403);
  expect((await adminApi.patch(`/api/rates/${id}`, { data: { per_km } })).status()).toBe(200); // same value, nothing changes for other tests
  expect((await adminApi.patch("/api/rates/rocket", { data: { per_km: 1 } })).status()).toBe(404);
});

test("reports: revenue, profit and late deliveries", async ({ staffApi, data }) => {
  const customer = await data.customer();
  const origin = `${data.prefix.toLowerCase()} town`;
  const onTime = await data.shipment({ customer_id: customer.id, origin, price: 10_000 });
  await data.setStatus(onTime.id, "picked_up", "in_transit", "delivered");
  await data.expense(onTime.id, { amount: 2500 });
  const late = await data.shipment({ customer_id: customer.id, pickup_date: day(-9), delivery_date: day(-4) });

  // Read the numbers with a far larger revenue, so this customer is always in the top 10.
  await superDb.from("shipments").update({ price: 90_000_000 }).eq("id", onTime.id);
  const report = await (await staffApi.get(`/api/reports?from=${day(-10)}&to=${day()}`)).json();
  expect(report.top_customers.find((c: { id: string }) => c.id === customer.id)).toMatchObject({ shipments: 1, revenue: 90_000_000 });
  expect(report.revenue_by_route.find((r: { route: string }) => r.route.toLowerCase().startsWith(origin))).toMatchObject({ profit: 90_000_000 - 2500 });
  const lateIds = report.late_deliveries.map((s: { id: string }) => s.id);
  expect(lateIds).toContain(late.id);
  expect(lateIds).not.toContain(onTime.id);

  expect((await staffApi.get(`/api/reports?from=${day()}&to=${day(-1)}`)).status()).toBe(422);
  expect((await staffApi.get("/api/reports?from=x")).status()).toBe(422);
});

test("reminders: papers that expired or expire within 30 days", async ({ staffApi, data }) => {
  const driver = await data.driver({ license_expiry: day(10) });
  const vehicle = await data.vehicle({ insurance_expiry: day(-1), permit_expiry: day(29), puc_expiry: day(60) });
  const { expiring_papers } = await (await staffApi.get("/api/reminders")).json();
  const papersOf = (id: string) => expiring_papers.filter((p: { id: string }) => p.id === id).map((p: { paper: string }) => p.paper);
  expect(papersOf(driver.id)).toEqual(["Licence"]);
  expect(papersOf(vehicle.id)).toEqual(["Insurance", "Permit"]);
});
