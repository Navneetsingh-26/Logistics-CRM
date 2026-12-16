import { expect, test } from "../support/fixtures";

test("drivers: create, filter and edit", async ({ staffApi, data }) => {
  const driver = await data.driver();
  expect(driver.availability).toBe("available");
  const res = await staffApi.patch(`/api/drivers/${driver.id}`, { data: { availability: "off_duty" } });
  expect((await res.json()).availability).toBe("off_duty");
  const list = await (await staffApi.get(`/api/drivers?q=${data.prefix}&availability=off_duty`)).json();
  expect(list.total).toBe(1);
  expect((await (await staffApi.get(`/api/drivers?q=${data.prefix}&availability=available`)).json()).total).toBe(0);
});

test("vehicles: number is cleaned up and must be unique", async ({ staffApi, data }) => {
  const number = data.vehicleNumber();
  const spaced = `${number.slice(0, 4)} ${number.slice(4)}`.toLowerCase();
  const first = await staffApi.post("/api/vehicles", { data: { vehicle_number: spaced, vehicle_type: "truck" } });
  expect((await first.json()).vehicle_number).toBe(number);
  const again = await staffApi.post("/api/vehicles", { data: { vehicle_number: number, vehicle_type: "lcv" } });
  expect(again.status()).toBe(409);
  expect((await again.json()).error).toMatchObject({ code: "duplicate", fields: { vehicle_number: "This vehicle number is already used" } });
});

test("drivers: the same licence number twice is refused", async ({ staffApi, data }) => {
  const license_number = `${data.prefix}-LIC`;
  await data.driver({ license_number });
  const again = await staffApi.post("/api/drivers", { data: { name: `${data.prefix} Second`, phone: "+919876500001", license_number } });
  expect(again.status()).toBe(409);
  expect((await again.json()).error.fields).toEqual({ license_number: "This licence number is already used" });
});

test("vehicles: unknown type gives 422", async ({ staffApi }) => {
  const res = await staffApi.post("/api/vehicles", { data: { vehicle_number: "MH12AB1234", vehicle_type: "rocket" } });
  expect(res.status()).toBe(422);
  expect((await res.json()).error.fields).toHaveProperty("vehicle_type");
});
