// Describes the form for each table. RecordForm draws it, schemas.ts validates it.
import { AVAILABILITY, EXPENSE_CATEGORIES, GST_RATES, label, LEAD_STAGES, STATES, VEHICLE_TYPES } from "./constants";
import type { SchemaName } from "./entities";

export type Option = { value: string; label: string };
export type Field = {
  name: string;
  label: string;
  type?: "text" | "tel" | "email" | "number" | "date" | "textarea" | "select" | "hidden";
  options?: Option[];
  required?: boolean;
  /** A select whose value is sent as a number. */
  numeric?: boolean;
  /** Can be set when creating, but not changed later. */
  onlyNew?: boolean;
  hint?: string;
  /** Value for a new record. */
  initial?: string | number;
};

export const toOptions = (values: readonly string[]): Option[] => values.map((value) => ({ value, label: label(value) }));
const notes: Field = { name: "notes", label: "Notes", type: "textarea" };
const availability: Field = {
  name: "availability", label: "Availability", type: "select", options: toOptions(AVAILABILITY), required: true, initial: "available",
};

const gstFields: Field[] = [
  { name: "gstin", label: "GSTIN", hint: "The state is filled from the GSTIN" },
  { name: "state_code", label: "State", type: "select", options: Object.entries(STATES).map(([value, name]) => ({ value, label: `${name} (${value})` })), hint: "Needed to choose CGST + SGST or IGST" },
];
const route: Field[] = [
  { name: "origin", label: "Origin", required: true, hint: "City only. Shown on the public tracking page." },
  { name: "destination", label: "Destination", required: true, hint: "City only. Shown on the public tracking page." },
];

/** Lists that come from the database, e.g. all customers. */
export type Lookups = Partial<Record<"customers" | "drivers" | "vehicles" | "leads", Option[]>>;

export const formFields: Record<SchemaName, (lookups?: Lookups) => Field[]> = {
  customers: () => [
    { name: "company", label: "Company", required: true },
    { name: "contact_name", label: "Contact person", required: true },
    { name: "phone", label: "Phone", type: "tel", required: true, hint: "10 to 14 digits, for example +919876543210" },
    { name: "email", label: "Email", type: "email" },
    { name: "address", label: "Address", type: "textarea" },
    ...gstFields,
    notes,
  ],
  drivers: () => [
    { name: "name", label: "Name", required: true },
    { name: "phone", label: "Phone", type: "tel", required: true },
    { name: "license_number", label: "Licence number" },
    { name: "license_expiry", label: "Licence expiry", type: "date" },
    availability,
    notes,
  ],
  vehicles: () => [
    { name: "vehicle_number", label: "Vehicle number", required: true, hint: "For example MH12AB1234" },
    { name: "vehicle_type", label: "Type", type: "select", options: toOptions(VEHICLE_TYPES), required: true },
    { name: "capacity_kg", label: "Capacity (kg)", type: "number" },
    { name: "insurance_expiry", label: "Insurance expiry", type: "date" },
    { name: "permit_expiry", label: "Permit expiry", type: "date" },
    { name: "puc_expiry", label: "PUC expiry", type: "date", hint: "Pollution certificate" },
    availability,
    notes,
  ],
  shipments: (lookups = {}) => [
    { name: "customer_id", label: "Customer", type: "select", options: lookups.customers ?? [], required: true },
    { name: "carrier", label: "Carrier", hint: "Transport company, if you hire one" },
    ...route,
    { name: "pickup_date", label: "Pickup date", type: "date", required: true },
    { name: "delivery_date", label: "Delivery date", type: "date", required: true },
    { name: "weight_kg", label: "Weight (kg)", type: "number", required: true },
    { name: "price", label: "Price before GST (₹)", type: "number", required: true },
    { name: "driver_id", label: "Driver", type: "select", options: lookups.drivers ?? [] },
    { name: "vehicle_id", label: "Vehicle", type: "select", options: lookups.vehicles ?? [] },
    notes,
  ],
  leads: () => [
    { name: "company", label: "Company", required: true },
    { name: "contact_name", label: "Contact person", required: true },
    { name: "phone", label: "Phone", type: "tel", required: true },
    { name: "email", label: "Email", type: "email" },
    { name: "source", label: "Source", hint: "For example website, phone call, referral" },
    { name: "stage", label: "Stage", type: "select", options: toOptions(LEAD_STAGES), required: true, initial: "new_lead" },
    { name: "next_follow_up", label: "Next follow-up", type: "date", hint: "You get a reminder on this day" },
    notes,
  ],
  quotes: (lookups = {}) => [
    { name: "lead_id", label: "Lead", type: "select", options: lookups.leads ?? [], hint: "Choose a lead or a customer" },
    { name: "customer_id", label: "Customer", type: "select", options: lookups.customers ?? [] },
    ...route,
    { name: "vehicle_type", label: "Vehicle type", type: "select", options: toOptions(VEHICLE_TYPES), required: true },
    { name: "distance_km", label: "Distance (km)", type: "number" },
    { name: "weight_kg", label: "Weight (kg)", type: "number", required: true },
    { name: "price", label: "Price before GST (₹)", type: "number", required: true },
    { name: "pickup_date", label: "Pickup date", type: "date", required: true },
    { name: "delivery_date", label: "Delivery date", type: "date", required: true },
    { name: "valid_until", label: "Valid until", type: "date", required: true },
    notes,
  ],
  invoices: (lookups = {}) => [
    { name: "customer_id", label: "Customer", type: "select", options: lookups.customers ?? [], required: true, onlyNew: true },
    { name: "shipment_id", label: "Shipment", type: "hidden", onlyNew: true },
    { name: "issue_date", label: "Issue date", type: "date", required: true, onlyNew: true },
    { name: "due_date", label: "Due date", type: "date", required: true },
    { name: "description", label: "Description", required: true },
    { name: "taxable_amount", label: "Amount before GST (₹)", type: "number", required: true },
    { name: "gst_rate", label: "GST rate", type: "select", numeric: true, options: GST_RATES.map((r) => ({ value: String(r), label: `${r}%` })), required: true, initial: 18 },
    notes,
  ],
  expenses: () => [
    { name: "shipment_id", label: "Shipment", type: "hidden", onlyNew: true },
    { name: "category", label: "Category", type: "select", options: toOptions(EXPENSE_CATEGORIES), required: true },
    { name: "amount", label: "Amount (₹)", type: "number", required: true },
    { name: "spent_on", label: "Date", type: "date", required: true },
    { name: "notes", label: "Expense note" },
  ],
  rates: () => [
    { name: "base_fare", label: "Base fare (₹)", type: "number", required: true },
    { name: "per_km", label: "Price per km (₹)", type: "number", required: true },
    { name: "per_kg", label: "Price per kg (₹)", type: "number", required: true },
    { name: "minimum_price", label: "Minimum price (₹)", type: "number", required: true },
  ],
  settings: () => [
    { name: "name", label: "Company name", required: true },
    { name: "phone", label: "Phone", type: "tel" },
    { name: "email", label: "Email", type: "email" },
    { name: "address", label: "Address", type: "textarea" },
    gstFields[0],
    { ...gstFields[1], required: true },
  ],
};
