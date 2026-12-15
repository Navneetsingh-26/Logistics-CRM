import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { DeleteButton } from "@/components/DeleteButton";
import { QuoteTable } from "@/components/QuoteTable";
import { Badge, Details, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { findRecord, listRecords } from "@/lib/data";
import { formatDate } from "@/lib/format";
import type { Lead, Quote } from "@/lib/types";

export const metadata = { title: "Lead" };

export default async function Page({ params }: PageProps<"/leads/[id]">) {
  const { id } = await params;
  const { db, isAdmin } = await requireStaff();
  const lead = await findRecord<Lead>(db, "leads", id);
  if (!lead) notFound();
  const quotes = await listRecords<Quote>(db, "quotes", { lead_id: id });
  const isOpen = lead.stage === "new_lead" || lead.stage === "quote_sent";
  return (
    <>
      <PageHeader back={{ href: "/leads", label: "Leads" }}
        title={<span className="flex flex-wrap items-center gap-3">{lead.company}<span data-testid="lead-stage"><Badge value={lead.stage} /></span></span>}>
        {isOpen && <ActionButton method="PATCH" url={`/api/leads/${id}`} body={{ stage: "lost", next_follow_up: null }}>Mark as lost</ActionButton>}
        {lead.stage === "lost" && <ActionButton method="PATCH" url={`/api/leads/${id}`} body={{ stage: "new_lead" }}>Open again</ActionButton>}
        <Link className="btn" href={`/leads/${id}/edit`}>Edit</Link>
        {isAdmin && <DeleteButton url={`/api/leads/${id}`} name={lead.company} returnTo="/leads" />}
      </PageHeader>
      <section className="card mb-6">
        <Details items={[
          ["Contact person", lead.contact_name], ["Phone", lead.phone], ["Email", lead.email], ["Source", lead.source],
          ["Next follow-up", formatDate(lead.next_follow_up)],
          ["Customer", lead.customer_id && <Link key="c" className="link" href={`/customers/${lead.customer_id}`}>Open customer</Link>],
          ["Notes", lead.notes],
        ]} />
      </section>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2>Quotes ({quotes.total})</h2>
        <Link className="btn" href={`/quotes/new?lead=${id}`}>New quote</Link>
      </div>
      <QuoteTable rows={quotes.data} />
    </>
  );
}
