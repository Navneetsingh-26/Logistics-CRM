import type { QuoteStatus, Role, ShipmentStatus } from "./constants";

export type Customer = {
  id: string; company: string; contact_name: string; phone: string; email: string | null;
  address: string | null; gstin: string | null; state_code: string | null; notes: string | null; created_at: string;
};
export type Driver = {
  id: string; name: string; phone: string; license_number: string | null; license_expiry: string | null; availability: string; notes: string | null;
};
export type Vehicle = {
  id: string; vehicle_number: string; vehicle_type: string; capacity_kg: number | null; availability: string;
  insurance_expiry: string | null; permit_expiry: string | null; puc_expiry: string | null; notes: string | null;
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
export type Lead = {
  id: string; company: string; contact_name: string; phone: string; email: string | null; source: string | null;
  stage: string; next_follow_up: string | null; notes: string | null; customer_id: string | null; created_at: string;
};
export type Quote = {
  id: string; quote_number: string; lead_id: string | null; customer_id: string | null; origin: string; destination: string;
  vehicle_type: string; distance_km: number | null; weight_kg: number; price: number; pickup_date: string; delivery_date: string;
  valid_until: string; status: QuoteStatus; shipment_id: string | null; notes: string | null;
  lead: { id: string; company: string } | null; customer: { id: string; company: string } | null;
  shipment: { id: string; tracking_number: string } | null;
};
export type Party = {
  name: string; address: string | null; phone: string | null; email: string | null; gstin: string | null; state_code: string | null;
};
export type Invoice = {
  id: string; invoice_number: string; customer_id: string; shipment_id: string | null; issue_date: string; due_date: string;
  description: string; taxable_amount: number; gst_rate: number; cgst: number; sgst: number; igst: number; total: number;
  paid_on: string | null; status: string; seller: Party; buyer: Party; notes: string | null;
  customer: { id: string; company: string }; shipment: { id: string; tracking_number: string } | null;
};
export type PublicTracking = {
  tracking_number: string; status: ShipmentStatus; origin: string; destination: string; pickup_date: string; delivery_date: string;
  delivered_at: string | null; history: { status: ShipmentStatus; changed_at: string }[];
};
export type Expense = { id: string; shipment_id: string; category: string; amount: number; spent_on: string; notes: string | null };
export type ShipmentDocument = {
  id: string; shipment_id: string; kind: string; file_name: string; mime_type: string; size_bytes: number; uploaded_by: string | null; created_at: string;
};
export type RateCard = { id: string; base_fare: number; per_km: number; per_kg: number; minimum_price: number };
export type ExpiringPaper = { entity: "drivers" | "vehicles"; id: string; name: string; paper: string; expires_on: string };
export type Trip = {
  id: string; tracking_number: string; status: ShipmentStatus; origin: string; destination: string; pickup_date: string; delivery_date: string;
  delivered_at: string | null; weight_kg: number; vehicle_number: string | null; company: string; contact_name: string; phone: string;
  address: string | null; proof_count: number;
};
export type Report = {
  totals: { shipments: number; revenue: number; expenses: number; profit: number };
  top_customers: { id: string; company: string; shipments: number; revenue: number }[];
  revenue_by_route: { route: string; shipments: number; revenue: number; profit: number }[];
  late_deliveries: { id: string; tracking_number: string; company: string; delivery_date: string; delivered_on: string | null; days_late: number }[];
};
