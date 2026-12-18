// Validation rules. The forms and the API use the same rules, so they cannot drift apart.
// Unknown fields are rejected (strictObject), e.g. nobody can send "tracking_number".
import { z } from "zod";
import { AVAILABILITY, EXPENSE_CATEGORIES, GST_RATES, LEAD_STAGES, QUOTE_STATUSES, ROLES, SHIPMENT_STATUSES, STATES, VEHICLE_TYPES } from "./constants";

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

const gstin = z.string().nullish().transform((v) => v?.replace(/\s/g, "").toUpperCase() || null)
  .pipe(z.string().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/, "Enter a GSTIN like 27ABCDE1234F1Z5")
    .refine((v) => v.slice(0, 2) in STATES, "The first two digits are not a known state code").nullable());
const stateCode = z.string().nullish().transform((v) => v || null)
  .pipe(z.string().refine((v) => v in STATES, "Choose a state").nullable());

const optionalDate = (name: string) => date(name).nullish().transform((v) => v ?? null);

const customer = z.strictObject({
  company: requiredText("Company"),
  contact_name: requiredText("Contact person", 2, 120),
  phone,
  email: optionalEmail,
  address: optionalText(500),
  gstin,
  state_code: stateCode,
  notes: optionalText(2000),
});

const driver = z.strictObject({
  name: requiredText("Name", 2, 120),
  phone,
  license_number: optionalText(30),
  license_expiry: optionalDate("Licence expiry"),
  availability: z.enum(AVAILABILITY, { error: "Choose an availability" }).optional(),
  notes: optionalText(2000),
});

const vehicle = z.strictObject({
  vehicle_number: z.string({ error: "Vehicle number is required" })
    .transform((v) => v.replace(/[\s-]/g, "").toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{6,11}$/, "Enter a vehicle number like MH12AB1234")),
  vehicle_type: z.enum(VEHICLE_TYPES, { error: "Choose a vehicle type" }),
  capacity_kg: optionalAmount("Capacity"),
  insurance_expiry: optionalDate("Insurance expiry"),
  permit_expiry: optionalDate("Permit expiry"),
  puc_expiry: optionalDate("PUC expiry"),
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

const lead = z.strictObject({
  company: requiredText("Company"),
  contact_name: requiredText("Contact person", 2, 120),
  phone,
  email: optionalEmail,
  source: optionalText(80),
  stage: z.enum(LEAD_STAGES, { error: "Choose a stage" }).optional(),
  next_follow_up: optionalDate("Next follow-up"),
  notes: optionalText(2000),
});

const quote = z.strictObject({
  lead_id: optionalId,
  customer_id: optionalId,
  origin: requiredText("Origin"),
  destination: requiredText("Destination"),
  vehicle_type: z.enum(VEHICLE_TYPES, { error: "Choose a vehicle type" }),
  distance_km: optionalAmount("Distance"),
  weight_kg: amount("Weight", { above: true }),
  price: amount("Price"),
  pickup_date: date("Pickup date"),
  delivery_date: date("Delivery date"),
  valid_until: date("Valid until"),
  notes: optionalText(2000),
});

const gstRate = z.number({ error: "Choose a GST rate" })
  .refine((v) => (GST_RATES as readonly number[]).includes(v), "Choose a GST rate");

const invoice = z.strictObject({
  customer_id: requiredId("customer"),
  shipment_id: optionalId,
  issue_date: date("Issue date"),
  due_date: date("Due date"),
  description: requiredText("Description", 2, 300),
  taxable_amount: amount("Amount", { above: true }),
  gst_rate: gstRate,
  notes: optionalText(1000),
});

const settings = z.strictObject({
  name: requiredText("Company name"),
  address: optionalText(500),
  phone: phone.nullish().transform((v) => v ?? null),
  email: optionalEmail,
  gstin,
  state_code: z.string({ error: "Choose a state" }).refine((v) => v in STATES, "Choose a state"),
});

const expense = z.strictObject({
  shipment_id: requiredId("shipment"),
  category: z.enum(EXPENSE_CATEGORIES, { error: "Choose a category" }),
  amount: amount("Amount", { above: true }),
  spent_on: date("Date"),
  notes: optionalText(500),
});

const rate = z.strictObject({
  base_fare: amount("Base fare", { max: 999_999 }),
  per_km: amount("Price per km", { max: 99_999 }),
  per_kg: amount("Price per kg", { max: 99_999 }),
  minimum_price: amount("Minimum price", { max: 9_999_999 }),
});

const datesInOrder = (v: { pickup_date: string; delivery_date: string }) => v.delivery_date >= v.pickup_date;
const datesError = { path: ["delivery_date"], message: "Delivery date cannot be before pickup date" };

/**
 * "create" is used for new records, "update" for edits, where every field is optional.
 * Checks between two fields cannot run on a partial edit. The database does those.
 */
export const schemas = {
  customers: { create: customer, update: customer.partial() },
  drivers: { create: driver, update: driver.partial() },
  vehicles: { create: vehicle, update: vehicle.partial() },
  shipments: { create: shipment.refine(datesInOrder, datesError), update: shipment.partial() },
  leads: { create: lead, update: lead.partial() },
  quotes: {
    create: quote.refine(datesInOrder, datesError)
      .refine((q) => q.lead_id || q.customer_id, { path: ["customer_id"], message: "Choose a customer or a lead" }),
    update: quote.partial(),
  },
  invoices: {
    create: invoice.refine((i) => i.due_date >= i.issue_date, { path: ["due_date"], message: "Due date cannot be before issue date" }),
    // The customer, shipment and issue date of an issued invoice are fixed.
    update: invoice.omit({ customer_id: true, shipment_id: true, issue_date: true }).partial(),
  },
  expenses: { create: expense, update: expense.omit({ shipment_id: true }).partial() },
  rates: { create: rate, update: rate.partial() },
  settings: { create: settings, update: settings.partial() },
} as const;

export const quoteStatusSchema = z.strictObject({ status: z.enum(QUOTE_STATUSES, { error: "Choose a valid status" }) });
/** A date marks the invoice as paid. null marks it as unpaid again. */
export const paymentSchema = z.strictObject({ paid_on: date("Payment date").nullable() });

export const statusChangeSchema = z.strictObject({
  status: z.enum(SHIPMENT_STATUSES, { error: "Choose a valid status" }),
  note: optionalText(500),
});

export const rateQuerySchema = z.strictObject({
  vehicle_type: z.enum(VEHICLE_TYPES, { error: "Choose a vehicle type" }),
  distance_km: amount("Distance", { above: true, max: 10_000 }),
  weight_kg: amount("Weight", { above: true, max: 100_000 }),
});

export const userChangeSchema = z.strictObject({
  role: z.enum(ROLES, { error: "Choose a role" }),
  driver_id: optionalId,
}).refine((u) => (u.role === "driver") === Boolean(u.driver_id), {
  path: ["driver_id"], message: "Choose a driver record for the driver role, and only for that role",
});

export const reportQuerySchema = z.object({ from: date("From"), to: date("To") })
  .refine((r) => r.from <= r.to, { path: ["to"], message: "The end date cannot be before the start date" });

export const forgotPasswordSchema = z.strictObject({
  email: z.string({ error: "Email is required" }).trim().toLowerCase().pipe(z.email("Enter a valid email address").max(254)),
});

// 72 is the most that the password hashing in Supabase uses.
export const newPasswordSchema = z.strictObject({
  password: z.string({ error: "Password is required" }).min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
  confirm: z.string({ error: "Type the password again" }),
}).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The two passwords are not the same" });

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
