import { expect, test } from "../support/fixtures";
import { directDb } from "../support/supabase";

const PUBLIC_FIELDS = ["delivered_at", "delivery_date", "destination", "history", "origin", "pickup_date", "status", "tracking_number"];

test("anyone can track a shipment, but sees no private data @smoke", async ({ guestApi, staffApi, data }) => {
  const customer = await data.customer({ contact_name: "Secret Person", phone: "+919811122233" });
  const driver = await data.driver({ name: `${data.prefix} SecretDriver` });
  const shipment = await data.shipment({
    customer_id: customer.id, driver_id: driver.id, carrier: "SecretCarrier", notes: "SecretNote", price: 98765, weight_kg: 4321,
  });
  await staffApi.post(`/api/shipments/${shipment.id}/status`, { data: { status: "picked_up", note: "SecretHistoryNote" } });

  const res = await guestApi.get(`/api/track/${shipment.tracking_number}`);
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(Object.keys(body).sort()).toEqual(PUBLIC_FIELDS);
  expect(Object.keys(body.history[0]).sort()).toEqual(["changed_at", "status"]);
  expect(body).toMatchObject({ status: "picked_up", origin: "Pune", destination: "Mumbai" });

  const secrets = ["Secret", "98765", "4321", "9811122233", data.prefix, shipment.id, customer.id, driver.id];
  const text = JSON.stringify(body);
  for (const secret of secrets) expect(text).not.toContain(secret);
  // The web page must not hide them in its HTML either.
  const html = await (await guestApi.get(`/track/${shipment.tracking_number}`)).text();
  for (const secret of secrets) expect(html).not.toContain(secret);

  // The database function called directly returns the same short list.
  const direct = await (await directDb()).rpc("track_shipment", { p_tracking_number: shipment.tracking_number });
  expect(Object.keys(direct.data).sort()).toEqual(PUBLIC_FIELDS);
});

test("unknown and strange tracking numbers give 404", async ({ guestApi }) => {
  for (const number of ["TRK-AAAAAAAAAAAA", "1", "%25", "TRK-' or 1=1", "x".repeat(500)]) {
    expect((await guestApi.get(`/api/track/${encodeURIComponent(number)}`)).status(), number).toBe(404);
  }
});

test("tracking works in lower case", async ({ guestApi, data }) => {
  const { tracking_number } = await data.shipment();
  expect((await guestApi.get(`/api/track/${tracking_number.toLowerCase()}`)).status()).toBe(200);
});
