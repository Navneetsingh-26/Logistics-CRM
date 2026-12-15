import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { DeleteButton } from "@/components/DeleteButton";
import { Badge, Details, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { label } from "@/lib/constants";
import { findRecord } from "@/lib/data";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import type { Quote } from "@/lib/types";

export const metadata = { title: "Quote" };

export default async function Page({ params }: PageProps<"/quotes/[id]">) {
  const { id } = await params;
  const { db, isAdmin } = await requireStaff();
  const quote = await findRecord<Quote>(db, "quotes", id);
  if (!quote) notFound();
  const statusUrl = `/api/quotes/${id}/status`;
  const isOpen = quote.status === "draft" || quote.status === "sent";
  return (
    <>
      <PageHeader back={{ href: "/quotes", label: "Quotes" }}
        title={<span className="flex flex-wrap items-center gap-3"><span className="code">{quote.quote_number}</span><span data-testid="quote-status"><Badge value={quote.status} /></span></span>}>
        {quote.status === "draft" && <ActionButton primary url={statusUrl} body={{ status: "sent" }}>Mark as sent</ActionButton>}
        {quote.status === "sent" && <ActionButton primary url={statusUrl} body={{ status: "accepted" }}>Customer accepted</ActionButton>}
        {quote.status === "sent" && <ActionButton url={statusUrl} body={{ status: "rejected" }}>Customer rejected</ActionButton>}
        {quote.status === "accepted" && !quote.shipment && (
          <ActionButton primary url={`/api/quotes/${id}/convert`} goTo="/shipments/:id">Convert to shipment</ActionButton>
        )}
        {isOpen && <Link className="btn" href={`/quotes/${id}/edit`}>Edit</Link>}
        {isAdmin && <DeleteButton url={`/api/quotes/${id}`} name={quote.quote_number} returnTo="/quotes" />}
      </PageHeader>
      <section className="card">
        <Details items={[
          ["Lead", quote.lead && <Link key="l" className="link" href={`/leads/${quote.lead.id}`}>{quote.lead.company}</Link>],
          ["Customer", quote.customer && <Link key="c" className="link" href={`/customers/${quote.customer.id}`}>{quote.customer.company}</Link>],
          ["Origin", quote.origin], ["Destination", quote.destination],
          ["Vehicle type", label(quote.vehicle_type)], ["Distance (km)", quote.distance_km && formatNumber(quote.distance_km)],
          ["Weight (kg)", formatNumber(quote.weight_kg)], ["Price before GST", formatMoney(quote.price)],
          ["Pickup date", formatDate(quote.pickup_date)], ["Delivery date", formatDate(quote.delivery_date)],
          ["Valid until", formatDate(quote.valid_until)],
          ["Shipment", quote.shipment && <Link key="s" className="link code" href={`/shipments/${quote.shipment.id}`}>{quote.shipment.tracking_number}</Link>],
          ["Notes", quote.notes],
        ]} />
      </section>
    </>
  );
}
