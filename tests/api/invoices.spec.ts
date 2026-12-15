import { PDFDocument } from "pdf-lib";
import { expect, test } from "../support/fixtures";
import { day } from "../support/data";

test("same state: CGST and SGST. Other state: IGST @smoke", async ({ adminApi, data }) => {
  const { state_code: home } = await (await adminApi.get("/api/settings/company")).json();
  const other = home === "29" ? "27" : "29";

  const local = await data.invoice({ customer_id: (await data.customer({ state_code: home })).id, taxable_amount: 999.99 });
  expect(local).toMatchObject({ cgst: 90, sgst: 90, igst: 0, total: 1179.99, status: "unpaid" });
  expect(local.invoice_number).toMatch(/^INV\/\d\d-\d\d\/\d{4,}$/);
  expect(local.invoice_number.length).toBeLessThanOrEqual(16); // GST rule

  const far = await data.invoice({ customer_id: (await data.customer({ state_code: other })).id, gst_rate: 5 });
  expect(far).toMatchObject({ cgst: 0, sgst: 0, igst: 500, total: 10500 });
});

test("the state comes from the GSTIN", async ({ data }) => {
  const customer = await data.customer({ gstin: "29abcde1234f1z5", state_code: "27" });
  expect(customer).toMatchObject({ gstin: "29ABCDE1234F1Z5", state_code: "29" });
});

test("GST needs the customer's state", async ({ staffApi, data }) => {
  const customer = await data.customer();
  const res = await staffApi.post("/api/invoices", { data: data.invoiceValues(customer.id) });
  expect(res.status()).toBe(409);
  expect((await res.json()).error.message).toContain("state or GSTIN");
  expect((await staffApi.post("/api/invoices", { data: data.invoiceValues(customer.id, { gst_rate: 0 }) })).status()).toBe(201);
});

test("overdue, paid and unpaid", async ({ staffApi, data }) => {
  const invoice = await data.invoice({ issue_date: day(-30), due_date: day(-5) });
  expect(invoice.status).toBe("overdue");
  const pay = (paid_on: string | null) => staffApi.post(`/api/invoices/${invoice.id}/payment`, { data: { paid_on } });

  expect((await pay(day(2))).status()).toBe(422); // in the future
  expect((await pay(day(-60))).status()).toBe(422); // before the issue date
  expect((await (await pay(day())).json()).status).toBe("paid");
  expect((await staffApi.patch(`/api/invoices/${invoice.id}`, { data: { taxable_amount: 1 } })).status()).toBe(409);
  expect((await (await pay(null)).json()).status).toBe("overdue");

  const list = await (await staffApi.get(`/api/invoices?q=${data.prefix}&status=overdue`)).json();
  expect(list.total).toBe(1);
});

test("editing the amount calculates the tax again", async ({ staffApi, data }) => {
  const invoice = await data.invoice({ gst_rate: 18 });
  const edited = await (await staffApi.patch(`/api/invoices/${invoice.id}`, { data: { taxable_amount: 2000 } })).json();
  expect(edited.total).toBe(2360);
  expect(edited.invoice_number).toBe(invoice.invoice_number);
});

test("wrong input is refused", async ({ staffApi, data }) => {
  const customer = await data.customer({ state_code: "27" });
  const post = (over: object) => staffApi.post("/api/invoices", { data: data.invoiceValues(customer.id, over) });
  expect((await post({ gst_rate: 7 })).status()).toBe(422);
  expect((await post({ due_date: day(-1) })).status()).toBe(422);
  expect((await post({ issue_date: day(3) })).status()).toBe(422);
  expect((await post({ total: 1 })).status()).toBe(422);
});

test("a shipment can be invoiced once, and only for its own customer", async ({ staffApi, data }) => {
  const customer = await data.customer({ state_code: "27" });
  const stranger = await data.customer({ company: `${data.prefix} Stranger`, state_code: "27" });
  const shipment = await data.shipment({ customer_id: customer.id });
  const post = (customerId: string) => staffApi.post("/api/invoices", { data: data.invoiceValues(customerId, { shipment_id: shipment.id }) });
  expect((await post(stranger.id)).status()).toBe(409);
  expect((await post(customer.id)).status()).toBe(201);
  expect((await post(customer.id)).status()).toBe(409);
});

test("old invoices keep the old customer name", async ({ staffApi, data }) => {
  const invoice = await data.invoice();
  await staffApi.patch(`/api/customers/${invoice.customer_id}`, { data: { company: `${data.prefix} Renamed` } });
  const now = await (await staffApi.get(`/api/invoices/${invoice.id}`)).json();
  expect(now.buyer.name).toBe(`${data.prefix} Traders`);
});

test("PDF download, also with letters the PDF font does not have", async ({ staffApi, guestApi, data }) => {
  const invoice = await data.invoice({ notes: "धन्यवाद ₹ 100\n" + "long text ".repeat(80) });
  const res = await staffApi.get(`/api/invoices/${invoice.id}/pdf`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("application/pdf");
  expect(res.headers()["content-disposition"]).toContain(`${invoice.invoice_number.replaceAll("/", "-")}.pdf`);
  const pdf = await PDFDocument.load(await res.body());
  expect(pdf.getTitle()).toBe(`Invoice ${invoice.invoice_number}`);
  expect((await guestApi.get(`/api/invoices/${invoice.id}/pdf`)).status()).toBe(401);
});

test("only an admin can change company settings", async ({ staffApi, adminApi }) => {
  const now = await (await staffApi.get("/api/settings/company")).json();
  expect((await staffApi.patch("/api/settings/company", { data: { name: "Hacked" } })).status()).toBe(403);
  const same = await adminApi.patch("/api/settings/company", { data: { name: now.name } });
  expect(same.status()).toBe(200);
  expect((await adminApi.patch("/api/settings/company", { data: { gstin: "123" } })).status()).toBe(422);
});
