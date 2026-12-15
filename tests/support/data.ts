import { randomBytes } from "node:crypto";
import { expect, type APIRequestContext } from "@playwright/test";
import { superDb } from "./supabase";

export const day = (offset = 0) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + offset * 86_400_000));

type Row = Record<string, unknown> & { id: string };

/**
 * Makes test data through the real API and removes it after the test.
 * Every name starts with a unique prefix, so parallel tests never clash and
 * cleanup also finds records that were created through the browser.
 */
export class TestData {
  readonly prefix = `E2E-${randomBytes(4).toString("hex")}`;
  private vehicles: string[] = [];

  constructor(private api: APIRequestContext) {}

  async create<T extends Row = Row>(entity: string, values: Record<string, unknown>): Promise<T> {
    const res = await this.api.post(`/api/${entity}`, { data: values });
    expect(res.status(), `create ${entity}: ${await res.text()}`).toBe(201);
    return res.json();
  }

  customerValues = (over = {}) => ({ company: `${this.prefix} Traders`, contact_name: "Test Person", phone: "+919876543210", ...over });
  customer = (over = {}) => this.create("customers", this.customerValues(over));

  driver = (over = {}) => this.create("drivers", { name: `${this.prefix} Driver`, phone: "+919876500000", ...over });

  async vehicle(over = {}) {
    const vehicle = await this.create("vehicles", { vehicle_number: this.vehicleNumber(), vehicle_type: "truck", ...over });
    return vehicle;
  }
  /** A new vehicle number that cleanup will also remove. */
  vehicleNumber() {
    const number = `TS${randomBytes(4).toString("hex").toUpperCase()}`;
    this.vehicles.push(number);
    return number;
  }

  shipmentValues = (customer_id: string, over = {}) => ({
    customer_id, origin: "Pune", destination: "Mumbai", pickup_date: day(), delivery_date: day(2), weight_kg: 1200, price: 15000, ...over,
  });
  async shipment(over: Record<string, unknown> = {}) {
    const customer_id = (over.customer_id as string) ?? (await this.customer()).id;
    return this.create<Row & { tracking_number: string; status: string }>("shipments", this.shipmentValues(customer_id, over));
  }

  async setStatus(shipmentId: string, ...statuses: string[]) {
    for (const status of statuses) {
      const res = await this.api.post(`/api/shipments/${shipmentId}/status`, { data: { status } });
      expect(res.status(), await res.text()).toBe(200);
    }
  }

  leadValues = (over = {}) => ({ company: `${this.prefix} Lead`, contact_name: "Lead Person", phone: "+919876511111", ...over });
  lead = (over = {}) => this.create("leads", this.leadValues(over));

  quoteValues = (over = {}) => ({
    origin: "Pune", destination: "Goa", vehicle_type: "lcv", weight_kg: 900, price: 12000,
    pickup_date: day(1), delivery_date: day(3), valid_until: day(7), ...over,
  });
  quote = (over = {}) => this.create("quotes", this.quoteValues(over));

  invoiceValues = (customer_id: string, over = {}) => ({
    customer_id, issue_date: day(), due_date: day(15), description: "Transport Pune to Mumbai", taxable_amount: 10000, gst_rate: 18, ...over,
  });
  async invoice(over: Record<string, unknown> = {}) {
    const customer_id = (over.customer_id as string) ?? (await this.customer({ state_code: "27" })).id;
    return this.create<Row & { invoice_number: string }>("invoices", this.invoiceValues(customer_id, over));
  }

  expense = (shipment_id: string, over = {}) => this.create("expenses", { shipment_id, category: "fuel", amount: 500, spent_on: day(), ...over });

  async cleanup() {
    const mine = `${this.prefix}%`;
    const { data: customers } = await superDb.from("customers").select("id").ilike("company", mine);
    const ids = (customers ?? []).map((c) => c.id);
    const { data: leads } = await superDb.from("leads").select("id").ilike("company", mine);
    const leadIds = (leads ?? []).map((l) => l.id);
    const { data: files } = await superDb.from("documents").select("path, shipments!inner(customer_id)").in("shipments.customer_id", ids);
    if (files?.length) await superDb.storage.from("shipment-documents").remove(files.map((f) => f.path));
    // Order matters: first the records that point to others.
    const steps = [
      superDb.from("invoices").delete().in("customer_id", ids),
      superDb.from("quotes").delete().in("customer_id", ids),
      superDb.from("quotes").delete().in("lead_id", leadIds),
      superDb.from("leads").delete().in("id", leadIds),
      superDb.from("shipments").delete().in("customer_id", ids),
      superDb.from("customers").delete().in("id", ids),
      superDb.from("drivers").delete().ilike("name", mine),
      superDb.from("vehicles").delete().in("vehicle_number", this.vehicles),
    ];
    for (const step of steps) {
      const { error } = await step;
      if (error) throw new Error(`Cleanup failed: ${error.message}`);
    }
  }
}
