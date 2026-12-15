import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { DeleteButton } from "@/components/DeleteButton";
import { Badge, Details, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { stateName } from "@/lib/constants";
import { findRecord } from "@/lib/data";
import { formatDate, formatMoney, formatNumber, todayInIndia } from "@/lib/format";
import type { Invoice } from "@/lib/types";

export const metadata = { title: "Invoice" };

export default async function Page({ params }: PageProps<"/invoices/[id]">) {
  const { id } = await params;
  const { db, isAdmin } = await requireStaff();
  const invoice = await findRecord<Invoice>(db, "invoices", id);
  if (!invoice) notFound();
  const payment = `/api/invoices/${id}/payment`;
  const half = formatNumber(invoice.gst_rate / 2);
  const lines: [string, number][] = [
    ["Amount before GST", invoice.taxable_amount],
    ...(invoice.cgst > 0 ? [[`CGST ${half}%`, invoice.cgst], [`SGST ${half}%`, invoice.sgst]] as [string, number][] : []),
    ...(invoice.igst > 0 ? [[`IGST ${formatNumber(invoice.gst_rate)}%`, invoice.igst]] as [string, number][] : []),
  ];
  return (
    <>
      <PageHeader back={{ href: "/invoices", label: "Invoices" }}
        title={<span className="flex flex-wrap items-center gap-3"><span className="code">{invoice.invoice_number}</span><span data-testid="invoice-status"><Badge value={invoice.status} /></span></span>}>
        {invoice.paid_on
          ? <ActionButton url={payment} body={{ paid_on: null }}>Mark as unpaid</ActionButton>
          : <ActionButton primary url={payment} body={{ paid_on: todayInIndia() }}>Mark as paid</ActionButton>}
        <a className="btn" href={`/api/invoices/${id}/pdf`} download>Download PDF</a>
        {!invoice.paid_on && <Link className="btn" href={`/invoices/${id}/edit`}>Edit</Link>}
        {isAdmin && <DeleteButton url={`/api/invoices/${id}`} name={invoice.invoice_number} returnTo="/invoices" />}
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
        <section className="card">
          <Details items={[
            ["Customer", <Link key="c" className="link" href={`/customers/${invoice.customer.id}`}>{invoice.buyer.name}</Link>],
            ["Shipment", invoice.shipment && <Link key="s" className="link code" href={`/shipments/${invoice.shipment.id}`}>{invoice.shipment.tracking_number}</Link>],
            ["Customer GSTIN", invoice.buyer.gstin], ["Place of supply", stateName(invoice.buyer.state_code)],
            ["Issue date", formatDate(invoice.issue_date)], ["Due date", formatDate(invoice.due_date)],
            ["Description", invoice.description], ["Paid on", formatDate(invoice.paid_on)], ["Notes", invoice.notes],
          ]} />
        </section>
        <section className="card" aria-label="Amounts">
          <dl className="grid gap-2 text-sm">
            {lines.map(([name, value]) => <div key={name} className="flex justify-between gap-3"><dt>{name}</dt><dd className="tabular-nums">{formatMoney(value)}</dd></div>)}
            <div className="mt-2 flex justify-between gap-3 border-t border-ink-200 pt-3 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums" data-testid="invoice-total">{formatMoney(invoice.total)}</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}
