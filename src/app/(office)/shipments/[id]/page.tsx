import Link from "next/link";
import { notFound } from "next/navigation";
import { Documents } from "@/components/Documents";
import { Expenses } from "@/components/Expenses";
import { DeleteButton } from "@/components/DeleteButton";
import { StatusForm } from "@/components/StatusForm";
import { Badge, Details, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { label } from "@/lib/constants";
import { findRecord, listRecords } from "@/lib/data";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { listDocuments } from "@/lib/documents";
import type { Expense, HistoryEntry, Invoice, Shipment } from "@/lib/types";

export const metadata = { title: "Shipment" };

export default async function Page({ params }: PageProps<"/shipments/[id]">) {
  const { id } = await params;
  const { db, user, isAdmin } = await requireStaff();
  const shipment = await findRecord<Shipment>(db, "shipments", id);
  if (!shipment) notFound();
  const invoice = (await listRecords<Invoice>(db, "invoices", { shipment_id: id })).data[0];
  const expenses = (await listRecords<Expense>(db, "expenses", { shipment_id: id, pageSize: "500" }, 500)).data;
  const documents = await listDocuments(db, id);
  const { data: history } = await db.from("shipment_status_history")
    .select("id, status, note, changed_at").eq("shipment_id", id).order("id", { ascending: false }).returns<HistoryEntry[]>();

  return (
    <>
      <PageHeader back={{ href: "/shipments", label: "Shipments" }}
        title={<span className="flex flex-wrap items-center gap-3"><span className="code" data-testid="tracking-number">{shipment.tracking_number}</span><span data-testid="shipment-status"><Badge value={shipment.status} /></span></span>}>
        {!invoice && shipment.status !== "cancelled" && <Link className="btn btn-primary" href={`/invoices/new?shipment=${id}`}>Create invoice</Link>}
        <Link className="btn" href={`/shipments/${id}/edit`}>Edit</Link>
        {isAdmin && <DeleteButton url={`/api/shipments/${id}`} name={shipment.tracking_number} returnTo="/shipments" />}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="grid gap-6">
        <section className="card">
          <Details items={[
            ["Customer", <Link key="c" className="link" href={`/customers/${shipment.customer.id}`}>{shipment.customer.company}</Link>],
            ["Carrier", shipment.carrier],
            ["Origin", shipment.origin], ["Destination", shipment.destination],
            ["Pickup date", formatDate(shipment.pickup_date)], ["Delivery date", formatDate(shipment.delivery_date)],
            ["Driver", shipment.driver && <Link key="d" className="link" href={`/drivers/${shipment.driver.id}`}>{shipment.driver.name}</Link>],
            ["Vehicle", shipment.vehicle && <Link key="v" className="link code" href={`/vehicles/${shipment.vehicle.id}`}>{shipment.vehicle.vehicle_number}</Link>],
            ["Weight (kg)", formatNumber(shipment.weight_kg)], ["Price before GST", formatMoney(shipment.price)],
            ["Delivered at", formatDateTime(shipment.delivered_at)],
            ["Invoice", invoice && <Link key="i" className="link code" href={`/invoices/${invoice.id}`}>{invoice.invoice_number}</Link>],
            ["Public tracking page", <Link key="t" className="link" href={`/track/${shipment.tracking_number}`} target="_blank">Open</Link>],
            ["Notes", shipment.notes],
          ]} />
        </section>
        <Documents shipmentId={id} rows={documents} canDelete={(d) => isAdmin || d.uploaded_by === user.id} />
        <Expenses shipmentId={id} price={shipment.price} rows={expenses} isAdmin={isAdmin} />
        </div>
        <div className="grid gap-6">
          <section className="card" aria-label="Change status">
            <h2 className="mb-3">Change status</h2>
            <StatusForm url={`/api/shipments/${id}/status`} status={shipment.status} pickupDate={shipment.pickup_date} />
          </section>
          <section className="card" aria-label="Status history">
            <h2 className="mb-3">Status history</h2>
            <ol className="grid gap-3 border-l-2 border-ink-200 pl-4">
              {history?.map((h) => (
                <li key={h.id} className="text-sm">
                  <p className="font-medium">{label(h.status)}</p>
                  <p className="text-xs text-ink-600">{formatDateTime(h.changed_at)}</p>
                  {h.note && <p className="mt-1">{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
