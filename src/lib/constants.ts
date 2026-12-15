// Fixed lists used by the forms, the API and the tests.
export const ROLES = ["pending", "staff", "admin"] as const;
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

const LABELS: Record<string, string> = { lcv: "LCV", pod: "Proof of delivery", eway_bill: "E-way bill", lr: "LR" };

/** "in_transit" -> "In transit" */
export function label(value: string | null | undefined): string {
  if (!value) return "—";
  return LABELS[value] ?? (value.charAt(0).toUpperCase() + value.slice(1)).replaceAll("_", " ");
}
