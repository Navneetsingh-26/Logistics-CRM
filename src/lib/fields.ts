// Describes the form for each table. RecordForm draws it, schemas.ts validates it.
import { AVAILABILITY, label, VEHICLE_TYPES } from "./constants";
import type { EntityName } from "./entities";

export type Option = { value: string; label: string };
export type Field = {
  name: string;
  label: string;
  type?: "text" | "tel" | "email" | "number" | "date" | "textarea" | "select";
  options?: Option[];
  required?: boolean;
  hint?: string;
  /** Value for a new record. */
  initial?: string | number;
};

export const toOptions = (values: readonly string[]): Option[] => values.map((value) => ({ value, label: label(value) }));
const notes: Field = { name: "notes", label: "Notes", type: "textarea" };
const availability: Field = {
  name: "availability", label: "Availability", type: "select", options: toOptions(AVAILABILITY), required: true, initial: "available",
};

/** Lists that come from the database, e.g. all customers. */
export type Lookups = Partial<Record<"customers" | "drivers" | "vehicles", Option[]>>;

export const formFields: Record<EntityName, (lookups?: Lookups) => Field[]> = {
  customers: () => [
    { name: "company", label: "Company", required: true },
    { name: "contact_name", label: "Contact person", required: true },
    { name: "phone", label: "Phone", type: "tel", required: true, hint: "10 to 14 digits, for example +919876543210" },
    { name: "email", label: "Email", type: "email" },
    { name: "address", label: "Address", type: "textarea" },
    notes,
  ],
  drivers: () => [
    { name: "name", label: "Name", required: true },
    { name: "phone", label: "Phone", type: "tel", required: true },
    { name: "license_number", label: "Licence number" },
    availability,
    notes,
  ],
  vehicles: () => [
    { name: "vehicle_number", label: "Vehicle number", required: true, hint: "For example MH12AB1234" },
    { name: "vehicle_type", label: "Type", type: "select", options: toOptions(VEHICLE_TYPES), required: true },
    { name: "capacity_kg", label: "Capacity (kg)", type: "number" },
    availability,
    notes,
  ],
  shipments: (lookups = {}) => [
    { name: "customer_id", label: "Customer", type: "select", options: lookups.customers ?? [], required: true },
    { name: "carrier", label: "Carrier", hint: "Transport company, if you hire one" },
    { name: "origin", label: "Origin", required: true },
    { name: "destination", label: "Destination", required: true },
    { name: "pickup_date", label: "Pickup date", type: "date", required: true },
    { name: "delivery_date", label: "Delivery date", type: "date", required: true },
    { name: "weight_kg", label: "Weight (kg)", type: "number", required: true },
    { name: "price", label: "Price before GST (₹)", type: "number", required: true },
    { name: "driver_id", label: "Driver", type: "select", options: lookups.drivers ?? [] },
    { name: "vehicle_id", label: "Vehicle", type: "select", options: lookups.vehicles ?? [] },
    notes,
  ],
};
