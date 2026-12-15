import { expect, test } from "../support/fixtures";
import { directDb, superDb } from "../support/supabase";
import { testUsers } from "../support/users";

const ENTITIES = ["customers", "drivers", "vehicles", "shipments", "leads", "quotes", "invoices", "expenses"];

for (const entity of ENTITIES) {
  test(`${entity}: not logged in gets 401`, async ({ guestApi }) => {
    const id = crypto.randomUUID();
    expect((await guestApi.get(`/api/${entity}`)).status()).toBe(401);
    expect((await guestApi.post(`/api/${entity}`, { data: {} })).status()).toBe(401);
    expect((await guestApi.patch(`/api/${entity}/${id}`, { data: {} })).status()).toBe(401);
    expect((await guestApi.delete(`/api/${entity}/${id}`)).status()).toBe(401);
  });

  test(`${entity}: a user without a role gets 403`, async ({ pendingApi }) => {
    expect((await pendingApi.get(`/api/${entity}`)).status()).toBe(403);
    expect((await pendingApi.post(`/api/${entity}`, { data: {} })).status()).toBe(403);
  });

  test(`${entity}: a driver gets 403`, async ({ driverApi }) => {
    expect((await driverApi.get(`/api/${entity}`)).status()).toBe(403);
    expect((await driverApi.post(`/api/${entity}`, { data: {} })).status()).toBe(403);
  });

  test(`${entity}: staff cannot delete, admin can`, async ({ data, staffApi, adminApi }) => {
    const make = { customers: () => data.customer(), drivers: () => data.driver(), vehicles: () => data.vehicle(), shipments: () => data.shipment(),
      leads: () => data.lead(), quotes: async () => data.quote({ lead_id: (await data.lead()).id }), invoices: () => data.invoice(),
      expenses: async () => data.expense((await data.shipment()).id) };
    const { id } = await make[entity as keyof typeof make]();
    expect((await staffApi.delete(`/api/${entity}/${id}`)).status()).toBe(403);
    expect((await adminApi.delete(`/api/${entity}/${id}`)).status()).toBe(204);
    expect((await adminApi.get(`/api/${entity}/${id}`)).status()).toBe(404);
  });
}

// These tests skip our API and call Supabase directly, like an attacker could.
test.describe("Row-level security without our API", () => {
  test("not logged in: every table is closed @smoke", async () => {
    const db = await directDb();
    for (const table of [...ENTITIES, "profiles", "shipment_status_history", "invoice_list", "invoice_counters", "company_settings", "documents", "expenses", "rate_cards"]) {
      const { data, error } = await db.from(table).select("*").limit(1);
      expect(data, table).toBeNull();
      expect(error?.code, table).toBe("42501");
    }
  });

  test("a user without a role sees no rows and cannot add any", async ({ data }) => {
    await data.shipment();
    const db = await directDb(testUsers().pending);
    for (const table of ENTITIES) expect((await db.from(table).select("id")).data, table).toEqual([]);
    expect((await db.from("customers").insert(data.customerValues())).error?.code).toBe("42501");
  });

  test("a user cannot give themselves a role", async () => {
    const { id } = testUsers().pending;
    const db = await directDb(testUsers().pending);
    expect((await db.from("profiles").update({ role: "admin" }).eq("id", id)).error?.code).toBe("42501");
    expect((await db.rpc("admin_set_user", { p_user_id: id, p_role: "admin" })).error?.code).toBe("42501");
    expect((await superDb.from("profiles").select("role").eq("id", id).single()).data?.role).toBe("pending");
  });

  test("staff cannot delete or write fake history", async ({ data }) => {
    const shipment = await data.shipment();
    const db = await directDb(testUsers().staff);
    expect((await db.from("shipments").delete().eq("id", shipment.id).select()).data).toEqual([]);
    const fake = await db.from("shipment_status_history").insert({ shipment_id: shipment.id, status: "delivered" });
    expect(fake.error?.code).toBe("42501");
  });

  test("staff cannot set invoice totals or link a shipment to a quote by hand", async ({ data }) => {
    const invoice = await data.invoice();
    const quote = await data.quote({ customer_id: invoice.customer_id });
    const db = await directDb(testUsers().staff);
    expect((await db.from("invoices").update({ total: 1 }).eq("id", invoice.id)).error?.code).toBe("42501");
    expect((await db.from("quotes").update({ shipment_id: null }).eq("id", quote.id)).error?.code).toBe("42501");
  });

  test("visitors and users without a role cannot convert quotes", async () => {
    const id = crypto.randomUUID();
    expect((await (await directDb()).rpc("convert_quote", { p_quote_id: id })).error?.code).toBe("42501");
    expect((await (await directDb(testUsers().pending)).rpc("convert_quote", { p_quote_id: id })).error?.code).toBe("42501");
  });

  test("nobody can pick a tracking number or skip a status", async ({ data }) => {
    const customer = await data.customer();
    const db = await directDb(testUsers().admin);
    const { data: row, error } = await db.from("shipments")
      .insert({ ...data.shipmentValues(customer.id), tracking_number: "TRK-1", status: "delivered" }).select().single();
    expect(error).toBeNull();
    expect(row.tracking_number).toMatch(/^TRK-[2-9A-HJ-NP-Z]{12}$/);
    expect(row.status).toBe("booked");
  });
});
