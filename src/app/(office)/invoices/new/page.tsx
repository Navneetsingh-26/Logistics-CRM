import { NewPage } from "@/components/EditPages";
import { requireStaff } from "@/lib/auth";
import { findRecord } from "@/lib/data";
import { addDays, todayInIndia } from "@/lib/format";
import type { Shipment } from "@/lib/types";

export const metadata = { title: "New invoice" };

export default async function Page({ searchParams }: PageProps<"/invoices/new">) {
  const { shipment: shipmentId } = await searchParams;
  const { db } = await requireStaff();
  const shipment = typeof shipmentId === "string" ? await findRecord<Shipment>(db, "shipments", shipmentId) : null;
  const today = todayInIndia();
  return (
    <NewPage entity="invoices" title={shipment ? `New invoice for ${shipment.tracking_number}` : "New invoice"} values={{
      issue_date: today, due_date: addDays(today, 15),
      ...(shipment && {
        customer_id: shipment.customer_id, shipment_id: shipment.id, taxable_amount: shipment.price,
        description: `Transport ${shipment.origin} to ${shipment.destination}`,
      }),
    }} />
  );
}
