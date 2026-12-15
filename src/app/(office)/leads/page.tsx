import Link from "next/link";
import { ListPage } from "@/components/ListPage";
import { Badge } from "@/components/ui";
import { LEAD_STAGES } from "@/lib/constants";
import { toOptions } from "@/lib/fields";
import { formatDate } from "@/lib/format";
import type { Lead } from "@/lib/types";

export const metadata = { title: "Leads" };

export default async function Page({ searchParams }: PageProps<"/leads">) {
  return (
    <ListPage<Lead> entity="leads" title="Leads" newLabel="New lead" query={await searchParams}
      actions={<Link href="/leads/board" className="btn">Pipeline board</Link>}
      filters={[{ name: "stage", label: "Stage", options: toOptions(LEAD_STAGES) }]}
      columns={[
        { header: "Company", cell: (l) => <Link className="link" href={`/leads/${l.id}`}>{l.company}</Link> },
        { header: "Contact person", cell: (l) => l.contact_name, wideOnly: true },
        { header: "Phone", cell: (l) => l.phone, wideOnly: true },
        { header: "Next follow-up", cell: (l) => formatDate(l.next_follow_up) },
        { header: "Stage", cell: (l) => <Badge value={l.stage} /> },
      ]} />
  );
}
