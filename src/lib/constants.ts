// Fixed lists used by the forms, the API and the tests.
export const ROLES = ["pending", "driver", "staff", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const SHIPMENT_STATUSES = ["booked", "picked_up", "in_transit", "delivered", "cancelled"] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

// Same rules as the database trigger shipment_before_write().
export const NEXT_STATUSES: Record<ShipmentStatus, ShipmentStatus[]> = {
  booked: ["picked_up", "cancelled"],
  picked_up: ["in_transit", "cancelled"],
  in_transit: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export const VEHICLE_TYPES = ["mini_truck", "lcv", "truck", "trailer", "container"] as const;
export const AVAILABILITY = ["available", "on_trip", "off_duty"] as const;

export const LEAD_STAGES = ["new_lead", "quote_sent", "won", "lost"] as const;
export const QUOTE_STATUSES = ["draft", "sent", "accepted", "rejected"] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];
export const INVOICE_STATUSES = ["unpaid", "overdue", "paid"] as const;
export const GST_RATES = [0, 5, 12, 18] as const;

export const EXPENSE_CATEGORIES = ["fuel", "toll", "driver_allowance", "loading", "carrier", "repair", "other"] as const;
export const DOCUMENT_KINDS = ["pod", "eway_bill", "lr", "invoice", "other"] as const;
export const DOCUMENT_BUCKET = "shipment-documents";
/** Free Vercel functions accept requests up to 4.5 MB, so 4 MB is a safe limit. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;

/** GST state codes. The first two digits of a GSTIN. */
export const STATES: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand",
  "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim",
  "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya",
  "18": "Assam", "19": "West Bengal", "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh",
  "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka", "30": "Goa",
  "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry", "35": "Andaman and Nicobar Islands",
  "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};
export const stateName = (code: string | null | undefined) => (code ? `${STATES[code] ?? "Unknown"} (${code})` : null);

const LABELS: Record<string, string> = { lcv: "LCV", pod: "Proof of delivery", eway_bill: "E-way bill", lr: "LR" };

/** "in_transit" -> "In transit" */
export function label(value: string | null | undefined): string {
  if (!value) return "—";
  return LABELS[value] ?? (value.charAt(0).toUpperCase() + value.slice(1)).replaceAll("_", " ");
}
