import Link from "next/link";
import { Badge, Empty, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { formatDate, todayInIndia } from "@/lib/format";
import { dueFollowUps, expiringPapers } from "@/lib/reminders";

export const metadata = { title: "Reminders" };

export default async function Page() {
  const { db } = await requireStaff();
  const [leads, papers] = await Promise.all([dueFollowUps(db), expiringPapers(db)]);
  const today = todayInIndia();
  return (
    <>
      <PageHeader title="Reminders" />
      <section aria-label="Follow-ups due" className="mb-8">
        <h2 className="mb-3">Follow-ups due ({leads.length})</h2>
        {leads.length === 0 ? <Empty>No follow-ups are due.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Lead</th><th scope="col">Contact</th><th scope="col">Due</th></tr></thead>
            <tbody>{leads.map((l) => (
              <tr key={l.id}><td><Link className="link" href={`/leads/${l.id}`}>{l.company}</Link></td><td>{l.contact_name}, <a className="link whitespace-nowrap" href={`tel:${l.phone}`}>{l.phone}</a></td><td>{formatDate(l.next_follow_up)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <section aria-label="Papers expiring">
        <h2 className="mb-3">Papers expired or expiring in 30 days ({papers.length})</h2>
        {papers.length === 0 ? <Empty>All papers are valid for at least 30 days.</Empty> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Driver or vehicle</th><th scope="col">Paper</th><th scope="col">Expires on</th><th scope="col">Status</th></tr></thead>
            <tbody>{papers.map((p) => (
              <tr key={p.id + p.paper}><td><Link className="link" href={`/${p.entity}/${p.id}`}>{p.name}</Link></td><td>{p.paper}</td><td>{formatDate(p.expires_on)}</td><td><Badge value={p.expires_on < today ? "expired" : "expiring"} /></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
