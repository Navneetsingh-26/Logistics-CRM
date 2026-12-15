import Link from "next/link";
import { BarList } from "@/components/BarList";
import { Empty, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatMoney, formatNumber, todayInIndia } from "@/lib/format";
import { dbError } from "@/lib/http";
import { fieldErrors, reportQuerySchema } from "@/lib/schemas";
import type { Report } from "@/lib/types";

export const metadata = { title: "Reports" };

export default async function Page({ searchParams }: PageProps<"/reports">) {
  const { db } = await requireStaff();
  const query = await searchParams;
  const today = todayInIndia();
  const range = { from: typeof query.from === "string" ? query.from : `${today.slice(0, 8)}01`, to: typeof query.to === "string" ? query.to : today };
  const checked = reportQuerySchema.safeParse(range);
  let report: Report | null = null;
  if (checked.success) {
    const { data, error } = await db.rpc("business_report", { p_from: range.from, p_to: range.to });
    if (error) throw dbError(error);
    report = data;
  }
  const bars = (rows: { name: string; revenue: number; shipments: number }[]) => rows.map((r) => ({
    name: r.name, value: r.revenue, text: `${formatMoney(r.revenue)} (${r.shipments} trip${r.shipments === 1 ? "" : "s"})`,
  }));
  return (
    <>
      <PageHeader title="Reports" />
      <form className="mb-5 flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">From<input type="date" name="from" defaultValue={range.from} className="input mt-1" /></label>
        <label className="text-sm font-medium">To<input type="date" name="to" defaultValue={range.to} className="input mt-1" /></label>
        <button className="btn">Show report</button>
      </form>
      {!checked.success && <p role="alert" className="text-sm text-red-700">{Object.values(fieldErrors(checked.error))[0]}</p>}
      {report && (
        <>
          <dl className="card mb-6 grid grid-cols-2 gap-5 md:grid-cols-4">
            {([["Trips delivered", formatNumber(report.totals.shipments)], ["Revenue", formatMoney(report.totals.revenue)],
              ["Expenses", formatMoney(report.totals.expenses)], ["Profit", formatMoney(report.totals.profit)]]).map(([name, value]) => (
              <div key={name}><dt className="text-sm text-ink-600">{name}</dt><dd className="mt-1 text-xl font-semibold break-words">{value}</dd></div>
            ))}
          </dl>
          <p className="mb-5 text-sm text-ink-600">Money counts on the day of delivery. All amounts are before GST.</p>
          <div className="grid items-start gap-6 md:grid-cols-2">
            <section className="card" aria-label="Top customers"><h2 className="mb-4">Top customers</h2>
              {report.top_customers.length ? <BarList rows={bars(report.top_customers.map((c) => ({ ...c, name: c.company })))} /> : <p className="text-sm text-ink-600">No deliveries in these dates.</p>}
            </section>
            <section className="card" aria-label="Revenue by route"><h2 className="mb-4">Revenue by route</h2>
              {report.revenue_by_route.length ? <BarList rows={bars(report.revenue_by_route.map((r) => ({ ...r, name: r.route })))} /> : <p className="text-sm text-ink-600">No deliveries in these dates.</p>}
            </section>
          </div>
          <section className="mt-6" aria-label="Late deliveries"><h2 className="mb-3">Late deliveries ({report.late_deliveries.length})</h2>
            {report.late_deliveries.length === 0 ? <Empty>Nothing was late in these dates.</Empty> : (
              <div className="table-wrap"><table>
                <thead><tr><th scope="col">Tracking number</th><th scope="col">Customer</th><th scope="col">Promised</th><th scope="col">Delivered</th><th scope="col" className="num">Days late</th></tr></thead>
                <tbody>{report.late_deliveries.map((s) => (
                  <tr key={s.id}><td><Link className="link code" href={`/shipments/${s.id}`}>{s.tracking_number}</Link></td><td>{s.company}</td><td>{formatDate(s.delivery_date)}</td><td>{s.delivered_on ? formatDate(s.delivered_on) : "Not yet"}</td><td className="num">{s.days_late}</td></tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
        </>
      )}
    </>
  );
}
