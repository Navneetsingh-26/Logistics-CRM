import type { Role, ShipmentStatus } from "./constants";

export type Customer = {
  id: string; company: string; contact_name: string; phone: string; email: string | null;
  address: string | null; notes: string | null; created_at: string;
};
export type Driver = {
  id: string; name: string; phone: string; license_number: string | null; availability: string; notes: string | null;
};
export type Vehicle = {
  id: string; vehicle_number: string; vehicle_type: string; capacity_kg: number | null; availability: string; notes: string | null;
};
export type Shipment = {
  id: string; tracking_number: string; customer_id: string; origin: string; destination: string; carrier: string | null;
  driver_id: string | null; vehicle_id: string | null; pickup_date: string; delivery_date: string; delivered_at: string | null;
  weight_kg: number; price: number; status: ShipmentStatus; notes: string | null; created_at: string;
  customer: { id: string; company: string };
  driver: { id: string; name: string } | null;
  vehicle: { id: string; vehicle_number: string } | null;
};
export type HistoryEntry = { id: number; status: ShipmentStatus; note: string | null; changed_at: string };
export type Profile = { id: string; email: string; full_name: string; role: Role; created_at: string };
export type DashboardStats = {
  by_status: Record<ShipmentStatus, number>; shipments_this_week: number; revenue_this_month: number;
};
