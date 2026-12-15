import { readSheet } from "read-excel-file/node";
import { expect, test } from "../support/fixtures";
import { upload } from "../support/files";
import { superDb } from "../support/supabase";

const csv = (...lines: string[]) => upload("data.csv", Buffer.from(lines.join("\n")), "text/csv");

test("import customers from CSV @smoke", async ({ staffApi, data }) => {
  const file = csv("Phone,Company,Contact person,State,Notes", `9876543210,"${data.prefix}, One",Asha,Maharashtra (27),"He said ""hi"""`, `9876543211,${data.prefix} Two,Ravi,29,`);
  const res = await staffApi.post("/api/import/customers", { multipart: { file } });
  expect(res.status(), await res.text()).toBe(201);
  expect(await res.json()).toEqual({ imported: 2 });
  const { data: rows } = await (await staffApi.get(`/api/customers?q=${data.prefix}`)).json();
  expect(rows).toHaveLength(2);
  expect(rows.find((r: { phone: string }) => r.phone === "9876543210")).toMatchObject({ company: `${data.prefix}, One`, state_code: "27", notes: 'He said "hi"' });
});

test("one bad row stops the whole import and names the row", async ({ staffApi, data }) => {
  const file = csv("Company,Contact person,Phone", `${data.prefix} Good,Asha,9876543210`, `${data.prefix} Bad,Ravi,12`);
  const res = await staffApi.post("/api/import/customers", { multipart: { file } });
  expect(res.status()).toBe(422);
  expect((await res.json()).error.fields).toHaveProperty(["Row 3, Phone"]);
  expect((await (await staffApi.get(`/api/customers?q=${data.prefix}`)).json()).total).toBe(0);
});

test("missing columns, empty files and junk are refused", async ({ staffApi }) => {
  const post = (file: ReturnType<typeof upload>, entity = "customers") => staffApi.post(`/api/import/${entity}`, { multipart: { file } });
  const missing = await post(csv("Company", "Acme"));
  expect(missing.status()).toBe(422);
  expect((await missing.json()).error.message).toContain("Contact person, Phone");
  expect((await post(csv("Company,Contact person,Phone"))).status()).toBe(422);
  expect((await post(upload("x.xlsx", Buffer.from("PK broken zip")))).status()).toBe(422);
  expect((await post(csv("a"), "invoices")).status()).toBe(404);
});

test("an exported file can be imported again, as CSV and as Excel", async ({ staffApi, data }) => {
  await data.lead({ phone: "+919876511111", source: "=SUM(1,2)", next_follow_up: "2030-01-31" });
  for (const format of ["csv", "xlsx"]) {
    const file = await staffApi.get(`/api/export/leads?q=${data.prefix}&format=${format}`);
    expect(file.status()).toBe(200);
    expect(file.headers()["content-disposition"]).toMatch(new RegExp(`leads-.*\\.${format}`));
    const body = await file.body();
    // Formulas must arrive as harmless text.
    if (format === "csv") expect(body.toString()).toContain(`"'=SUM(1,2)"`);
    else expect((await readSheet(body))[1]).toContain("=SUM(1,2)");

    const back = await staffApi.post("/api/import/leads", { multipart: { file: upload(`leads.${format}`, body) } });
    expect(back.status(), await back.text()).toBe(201);
    const { data: rows } = await superDb.from("leads").select("phone, source, next_follow_up, stage").ilike("company", `${data.prefix}%`).order("created_at", { ascending: false }).limit(1);
    expect(rows![0]).toEqual({ phone: "+919876511111", source: "=SUM(1,2)", next_follow_up: "2030-01-31", stage: "new_lead" });
    await superDb.from("leads").delete().ilike("company", `${data.prefix}%`);
    await data.lead({ phone: "+919876511111", source: "=SUM(1,2)", next_follow_up: "2030-01-31" });
  }
});

test("every list can be exported, and only by the office", async ({ staffApi, guestApi, driverApi, data }) => {
  await data.invoice();
  await data.quote({ customer_id: (await data.shipment({ customer_id: (await data.customer()).id })).customer_id });
  for (const entity of ["customers", "drivers", "vehicles", "leads", "quotes", "shipments", "invoices"]) {
    for (const format of ["csv", "xlsx"]) expect((await staffApi.get(`/api/export/${entity}?format=${format}`)).status(), entity).toBe(200);
  }
  expect((await guestApi.get("/api/export/customers")).status()).toBe(401);
  expect((await driverApi.get("/api/export/customers")).status()).toBe(403);
  expect((await staffApi.get("/api/export/profiles")).status()).toBe(404);
  expect((await staffApi.get("/api/export/customers?format=exe")).status()).toBe(422);
});
