import { expect, test } from "../support/fixtures";

test("create, read, edit and delete a customer @smoke", async ({ staffApi, adminApi, data }) => {
  const created = await staffApi.post("/api/customers", { data: data.customerValues({ email: "person@example.com", notes: "  hello  " }) });
  expect(created.status()).toBe(201);
  const customer = await created.json();
  expect(created.headers().location).toBe(`/api/customers/${customer.id}`);
  expect(customer.notes).toBe("hello");

  const edited = await staffApi.patch(`/api/customers/${customer.id}`, { data: { contact_name: "New Person" } });
  expect(edited.status()).toBe(200);
  // Fields that were not sent must stay as they were.
  expect(await edited.json()).toMatchObject({ contact_name: "New Person", email: "person@example.com", notes: "hello" });

  expect((await adminApi.delete(`/api/customers/${customer.id}`)).status()).toBe(204);
  expect((await staffApi.get(`/api/customers/${customer.id}`)).status()).toBe(404);
});

test("bad values give 422 with a message for each field", async ({ staffApi }) => {
  const res = await staffApi.post("/api/customers", { data: { company: "", phone: "12", email: "nope", role: "admin" } });
  expect(res.status()).toBe(422);
  const { error } = await res.json();
  expect(error.code).toBe("validation_error");
  expect(Object.keys(error.fields).sort()).toEqual(["company", "contact_name", "email", "phone", "role"]);
});

test("broken JSON gives 400, empty edit gives 422", async ({ staffApi, data }) => {
  const broken = await staffApi.post("/api/customers", { data: Buffer.from("{oops"), headers: { "Content-Type": "application/json" } });
  expect(broken.status()).toBe(400);
  const { id } = await data.customer();
  expect((await staffApi.patch(`/api/customers/${id}`, { data: {} })).status()).toBe(422);
});

test("unknown or malformed id gives 404", async ({ staffApi }) => {
  expect((await staffApi.get(`/api/customers/${crypto.randomUUID()}`)).status()).toBe(404);
  expect((await staffApi.get("/api/customers/abc")).status()).toBe(404);
  expect((await staffApi.patch("/api/customers/abc", { data: { notes: "x" } })).status()).toBe(404);
});

test("a customer with shipments cannot be deleted", async ({ adminApi, data }) => {
  const customer = await data.customer();
  await data.shipment({ customer_id: customer.id });
  const res = await adminApi.delete(`/api/customers/${customer.id}`);
  expect(res.status()).toBe(409);
  expect((await res.json()).error.code).toBe("in_use");
});

test("search and paging", async ({ staffApi, data }) => {
  for (const n of [1, 2, 3]) await data.customer({ company: `${data.prefix} Shop ${n}` });
  const page = async (query: string) => (await staffApi.get(`/api/customers?q=${data.prefix}&${query}`)).json();

  const first = await page("pageSize=2");
  expect(first).toMatchObject({ page: 1, pageSize: 2, total: 3 });
  expect(first.data.map((c: { company: string }) => c.company)).toEqual([`${data.prefix} Shop 1`, `${data.prefix} Shop 2`]);
  expect((await page("pageSize=2&page=2")).data).toHaveLength(1);
  expect((await page("pageSize=2&page=99")).data).toEqual([]);
});

test("special characters in the search box are harmless", async ({ staffApi }) => {
  for (const q of [`"),id.not.is.null,("`, "%", "a,b", "(x)", "\\", "'; drop table customers; --"]) {
    const res = await staffApi.get(`/api/customers?q=${encodeURIComponent(q)}`);
    expect(res.status(), q).toBe(200);
  }
});
