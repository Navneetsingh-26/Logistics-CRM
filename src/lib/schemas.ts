// Validation rules. The forms and the API use the same rules, so they cannot drift apart.
// Unknown fields are rejected (strictObject), e.g. nobody can send "tracking_number".
import { z } from "zod";
import { AVAILABILITY, SHIPMENT_STATUSES, VEHICLE_TYPES } from "./constants";

const requiredText = (name: string, min = 2, max = 160) =>
  z.string({ error: `${name} is required` }).trim()
    .min(min, min === 1 ? `${name} is required` : `${name} must have at least ${min} characters`)
    .max(max, `${name} must have at most ${max} characters`);

const optionalText = (max = 160) =>
  z.string().trim().max(max, `Use at most ${max} characters`).nullish().transform((v) => v || null);

const phone = z.string({ error: "Phone is required" })
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(/^\+?[0-9]{10,14}$/, "Enter a phone number with 10 to 14 digits"));

const optionalEmail = z.string().trim().nullish().transform((v) => v || null)
  .pipe(z.email("Enter a valid email address").max(254).nullable());

const optionalId = z.string().nullish().transform((v) => v || null).pipe(z.uuid("Choose a valid option").nullable());
const requiredId = (name: string) => z.uuid({ error: `Choose a ${name}` });

const amount = (name: string, { min = 0, above = false, max = 99_999_999 } = {}) => {
  const base = z.number({ error: `${name} must be a number` }).max(max, `${name} is too large`);
  return above ? base.gt(min, `${name} must be more than ${min}`) : base.min(min, `${name} cannot be less than ${min}`);
};
const optionalAmount = (name: string) => amount(name, { above: true }).nullish().transform((v) => v ?? null);

const date = (name: string) => z.iso.date({ error: `${name} must be a valid date` });

const customer = z.strictObject({
  company: requiredText("Company"),
  contact_name: requiredText("Contact person", 2, 120),
  phone,
  email: optionalEmail,
  address: optionalText(500),
  notes: optionalText(2000),
});

const driver = z.strictObject({
  name: requiredText("Name", 2, 120),
  phone,
  license_number: optionalText(30),
  availability: z.enum(AVAILABILITY, { error: "Choose an availability" }).optional(),
  notes: optionalText(2000),
});

const vehicle = z.strictObject({
  vehicle_number: z.string({ error: "Vehicle number is required" })
    .transform((v) => v.replace(/[\s-]/g, "").toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{6,11}$/, "Enter a vehicle number like MH12AB1234")),
  vehicle_type: z.enum(VEHICLE_TYPES, { error: "Choose a vehicle type" }),
  capacity_kg: optionalAmount("Capacity"),
  availability: z.enum(AVAILABILITY, { error: "Choose an availability" }).optional(),
  notes: optionalText(2000),
});

const shipment = z.strictObject({
  customer_id: requiredId("customer"),
  origin: requiredText("Origin"),
  destination: requiredText("Destination"),
  carrier: optionalText(120),
  driver_id: optionalId,
  vehicle_id: optionalId,
  pickup_date: date("Pickup date"),
  delivery_date: date("Delivery date"),
  weight_kg: amount("Weight", { above: true }),
  price: amount("Price"),
  notes: optionalText(2000),
});

/** "base" checks each field alone. "create" also checks fields against each other. */
export const schemas = {
  customers: { base: customer, create: customer },
  drivers: { base: driver, create: driver },
  vehicles: { base: vehicle, create: vehicle },
  shipments: {
    base: shipment,
    create: shipment.refine((s) => s.delivery_date >= s.pickup_date, {
      path: ["delivery_date"], message: "Delivery date cannot be before pickup date",
    }),
  },
} as const;

export const statusChangeSchema = z.strictObject({
  status: z.enum(SHIPMENT_STATUSES, { error: "Choose a valid status" }),
  note: optionalText(500),
});

export const loginSchema = z.strictObject({
  email: z.email("Enter a valid email address"),
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(200),
});

/** Zod error -> { field: "message" } */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) out[key] ??= "This field is not allowed";
    } else {
      out[issue.path.join(".") || "form"] ??= issue.message;
    }
  }
  return out;
}
