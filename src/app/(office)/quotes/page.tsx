import Link from "next/link";
import { ListPage } from "@/components/ListPage";
import { Badge } from "@/components/ui";
import { QUOTE_STATUSES } from "@/lib/constants";
import { toOptions } from "@/lib/fields";
import { formatDate, formatMoney } from "@/lib/format";
import type { Quote } from "@/lib/types";

export const metadata = { title: "Quotes" };

export default async function Page({ searchParams }: PageProps<"/quotes">) {
  return (
    <ListPage<Quote> entity="quotes" title="Quotes" newLabel="New quote" query={await searchParams}
      filters={[{ name: "status", label: "Status", options: toOptions(QUOTE_STATUSES) }]}
      columns={[
        { header: "Quote", cell: (q) => <Link className="link code" href={`/quotes/${q.id}`}>{q.quote_number}</Link> },
        { header: "For", cell: (q) => q.customer?.company ?? q.lead?.company },
        { header: "Route", cell: (q) => `${q.origin} → ${q.destination}`, wideOnly: true },
        { header: "Valid until", cell: (q) => formatDate(q.valid_until), wideOnly: true },
        { header: "Price", cell: (q) => formatMoney(q.price), numeric: true },
        { header: "Status", cell: (q) => <Badge value={q.status} /> },
      ]} />
  );
}
