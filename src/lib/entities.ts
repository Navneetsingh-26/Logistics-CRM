// One place that describes how each table is listed and searched.
// The REST API (crud.ts) and the list pages both use it.
import type { schemas } from "./schemas";

export type SchemaName = keyof typeof schemas;
/** Every table with list, create, edit and delete. Settings and rates can only be edited. */
export type EntityName = Exclude<SchemaName, "settings" | "rates">;

export type Entity = {
  /** Where lists and single records are read from. */
  source: string;
  select: string;
  /** Text columns the search box looks in. */
  search: string[];
  /** Also search the name of the linked customer. */
  searchCustomer?: boolean;
  /** Columns allowed as exact filters, e.g. ?status=booked */
  filters: string[];
  sort: { column: string; ascending: boolean };
};

const newest = { column: "created_at", ascending: false };

export const entities: Record<EntityName, Entity> = {
  customers: {
    source: "customers", select: "*",
    search: ["company", "contact_name", "phone", "email"],
    filters: [], sort: { column: "company", ascending: true },
  },
  drivers: {
    source: "drivers", select: "*",
    search: ["name", "phone", "license_number"],
    filters: ["availability"], sort: { column: "name", ascending: true },
  },
  vehicles: {
    source: "vehicles", select: "*",
    search: ["vehicle_number"],
    filters: ["availability", "vehicle_type"], sort: { column: "vehicle_number", ascending: true },
  },
  shipments: {
    source: "shipments",
    select: "*, customer:customers(id, company), driver:drivers(id, name), vehicle:vehicles(id, vehicle_number)",
    search: ["tracking_number", "origin", "destination", "carrier"], searchCustomer: true,
    filters: ["status", "customer_id", "driver_id", "vehicle_id"], sort: newest,
  },
  leads: {
    source: "leads", select: "*",
    search: ["company", "contact_name", "phone", "email"],
    filters: ["stage"], sort: newest,
  },
  quotes: {
    source: "quotes",
    select: "*, lead:leads(id, company), customer:customers(id, company), shipment:shipments(id, tracking_number)",
    search: ["quote_number", "origin", "destination"], searchCustomer: true,
    filters: ["status", "lead_id", "customer_id"], sort: newest,
  },
  invoices: {
    source: "invoice_list",
    select: "*, customer:customers(id, company), shipment:shipments(id, tracking_number)",
    search: ["invoice_number", "description"], searchCustomer: true,
    filters: ["status", "customer_id", "shipment_id"], sort: newest,
  },
  expenses: {
    source: "expenses", select: "*",
    search: ["notes"], filters: ["shipment_id", "category"], sort: { column: "spent_on", ascending: true },
  },
};
