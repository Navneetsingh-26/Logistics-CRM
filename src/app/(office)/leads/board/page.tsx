import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { label, LEAD_STAGES } from "@/lib/constants";
import { listRecords } from "@/lib/data";
import { formatDate, todayInIndia } from "@/lib/format";
import type { Lead } from "@/lib/types";

export const metadata = { title: "Pipeline" };

export default async function Page() {
  const { db } = await requireStaff();
  const columns = await Promise.all(LEAD_STAGES.map(async (stage) => ({ stage, ...(await listRecords<Lead>(db, "leads", { stage, pageSize: "50" })) })));
  const today = todayInIndia();
  return (
    <>
      <PageHeader title="Pipeline" back={{ href: "/leads", label: "Leads" }}><Link href="/leads/new" className="btn btn-primary">New lead</Link></PageHeader>
      <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {columns.map(({ stage, data, total }) => (
          <section key={stage} aria-label={label(stage)} className="rounded-lg bg-ink-100 p-3">
            <h2 className="mb-3 flex justify-between px-1"><span>{label(stage)}</span><span className="font-normal text-ink-600">{total}</span></h2>
            <ul className="grid gap-2">
              {data.map((lead) => (
                <li key={lead.id}>
                  <Link href={`/leads/${lead.id}`} className="block rounded-md border border-ink-200 bg-white p-3 text-sm hover:border-ink-400">
                    <p className="font-medium">{lead.company}</p>
                    <p className="text-ink-600">{lead.contact_name}</p>
                    {lead.next_follow_up && (stage === "new_lead" || stage === "quote_sent") && (
                      <p className={`mt-2 text-xs ${lead.next_follow_up <= today ? "font-medium text-red-700" : "text-ink-600"}`}>
                        {lead.next_follow_up <= today ? "Follow-up due" : "Follow up"} {formatDate(lead.next_follow_up)}
                      </p>
                    )}
                  </Link>
                </li>
              ))}
              {total > data.length && <li className="px-1 text-sm"><Link className="link" href={`/leads?stage=${stage}`}>See all {total}</Link></li>}
              {total === 0 && <li className="px-1 py-4 text-sm text-ink-600">No leads here</li>}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
