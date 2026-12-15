import Link from "next/link";
import { ListPage } from "@/components/ListPage";
import { Badge } from "@/components/ui";
import { SHIPMENT_STATUSES } from "@/lib/constants";
import { toOptions } from "@/lib/fields";
import { formatDate, formatMoney } from "@/lib/format";
import type { Shipment } from "@/lib/types";

export const metadata = { title: "Shipments" };

export default async function Page({ searchParams }: PageProps<"/shipments">) {
  return (
    <ListPage<Shipment> entity="shipments" title="Shipments" newLabel="New shipment" query={await searchParams}
      filters={[{ name: "status", label: "Status", options: toOptions(SHIPMENT_STATUSES) }]}
      columns={[
        { header: "Tracking number", cell: (s) => <Link className="link code whitespace-nowrap" href={`/shipments/${s.id}`}>{s.tracking_number}</Link> },
        { header: "Customer", cell: (s) => s.customer.company },
        { header: "Route", cell: (s) => `${s.origin} → ${s.destination}`, wideOnly: true },
        { header: "Delivery date", cell: (s) => formatDate(s.delivery_date), wideOnly: true },
        { header: "Price", cell: (s) => formatMoney(s.price), numeric: true, wideOnly: true },
        { header: "Status", cell: (s) => <Badge value={s.status} /> },
      ]} />
  );
}
