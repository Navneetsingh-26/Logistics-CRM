import { expect, test } from "../support/fixtures";
import { day } from "../support/data";

test("lead, quote, accept, convert to shipment @smoke", async ({ staffApi, data }) => {
  const lead = await data.lead({ email: "lead@example.com", next_follow_up: day() });
  const quote = await data.quote({ lead_id: lead.id });
  expect(quote.quote_number).toMatch(/^Q-\d{4,}$/);
  expect(quote.status).toBe("draft");

  const leadNow = async () => (await staffApi.get(`/api/leads/${lead.id}`)).json();
  const setStatus = (status: string) => staffApi.post(`/api/quotes/${quote.id}/status`, { data: { status } });

  expect((await setStatus("sent")).status()).toBe(200);
  expect((await leadNow()).stage).toBe("quote_sent");
  expect((await staffApi.post(`/api/quotes/${quote.id}/convert`)).status()).toBe(409); // not accepted yet
  expect((await setStatus("accepted")).status()).toBe(200);
  expect(await leadNow()).toMatchObject({ stage: "won", next_follow_up: null });

  const converted = await staffApi.post(`/api/quotes/${quote.id}/convert`);
  expect(converted.status()).toBe(201);
  const shipment = await converted.json();
  expect(shipment).toMatchObject({ status: "booked", origin: "Pune", destination: "Goa", weight_kg: 900, price: 12000 });

  // The lead became a customer with the same details.
  const customer = await (await staffApi.get(`/api/customers/${shipment.customer_id}`)).json();
  expect(customer).toMatchObject({ company: lead.company, email: "lead@example.com" });
  expect((await leadNow()).customer_id).toBe(customer.id);
});

test("two clicks at the same time create only one shipment", async ({ staffApi, data }) => {
  const customer = await data.customer();
  const quote = await data.quote({ customer_id: customer.id });
  for (const status of ["sent", "accepted"]) await staffApi.post(`/api/quotes/${quote.id}/status`, { data: { status } });
  const results = await Promise.all([1, 2, 3].map(() => staffApi.post(`/api/quotes/${quote.id}/convert`)));
  expect(results.map((r) => r.status()).sort()).toEqual([201, 409, 409]);
  expect((await (await staffApi.get(`/api/shipments?customer_id=${customer.id}`)).json()).total).toBe(1);
});

test("quote rules", async ({ staffApi, data }) => {
  const customer = await data.customer();
  const nobody = await staffApi.post("/api/quotes", { data: data.quoteValues() });
  expect(nobody.status()).toBe(422);
  expect((await nobody.json()).error.fields).toHaveProperty("customer_id");

  const quote = await data.quote({ customer_id: customer.id, valid_until: day(-1) });
  const setStatus = (status: string) => staffApi.post(`/api/quotes/${quote.id}/status`, { data: { status } });
  expect((await setStatus("accepted")).status()).toBe(409); // must be sent first
  await setStatus("sent");
  expect((await setStatus("accepted")).status()).toBe(409); // expired
  await staffApi.patch(`/api/quotes/${quote.id}`, { data: { valid_until: day(5) } });
  expect((await setStatus("accepted")).status()).toBe(200);
  expect((await staffApi.patch(`/api/quotes/${quote.id}`, { data: { price: 1 } })).status()).toBe(409); // closed
});

test("reminders list only open leads that are due", async ({ staffApi, data }) => {
  const due = await data.lead({ company: `${data.prefix} due`, next_follow_up: day(-1) });
  const later = await data.lead({ company: `${data.prefix} later`, next_follow_up: day(4) });
  const lost = await data.lead({ company: `${data.prefix} lost`, next_follow_up: day(-1), stage: "lost" });
  const ids = (await (await staffApi.get("/api/reminders")).json()).follow_ups.map((l: { id: string }) => l.id);
  expect(ids).toContain(due.id);
  expect(ids).not.toContain(later.id);
  expect(ids).not.toContain(lost.id);
});
