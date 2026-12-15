import Link from "next/link";
import { ListPage } from "@/components/ListPage";
import { Badge } from "@/components/ui";
import { INVOICE_STATUSES } from "@/lib/constants";
import { toOptions } from "@/lib/fields";
import { formatDate, formatMoney } from "@/lib/format";
import type { Invoice } from "@/lib/types";

export const metadata = { title: "Invoices" };

export default async function Page({ searchParams }: PageProps<"/invoices">) {
  return (
    <ListPage<Invoice> entity="invoices" title="Invoices" newLabel="New invoice" query={await searchParams}
      filters={[{ name: "status", label: "Status", options: toOptions(INVOICE_STATUSES) }]}
      columns={[
        { header: "Invoice", cell: (i) => <Link className="link code whitespace-nowrap" href={`/invoices/${i.id}`}>{i.invoice_number}</Link> },
        { header: "Customer", cell: (i) => i.customer.company },
        { header: "Issue date", cell: (i) => formatDate(i.issue_date), wideOnly: true },
        { header: "Due date", cell: (i) => formatDate(i.due_date), wideOnly: true },
        { header: "Total", cell: (i) => formatMoney(i.total), numeric: true },
        { header: "Status", cell: (i) => <Badge value={i.status} /> },
      ]} />
  );
}
