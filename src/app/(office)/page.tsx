import Link from "next/link";
import { ShipmentTable } from "@/components/ShipmentTable";
import { BarList } from "@/components/BarList";
import { PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { label, SHIPMENT_STATUSES } from "@/lib/constants";
import { listRecords } from "@/lib/data";
import { formatMoney, formatNumber } from "@/lib/format";
import { dbError } from "@/lib/http";
import { dueFollowUps, expiringPapers } from "@/lib/reminders";
import type { DashboardStats, Shipment } from "@/lib/types";

export const metadata = { title: "Dashboard" };

function Tile({ name, value, note }: { name: string; value: string; note: string }) {
  return (
    <div className="card">
      <p className="text-sm text-ink-600">{name}</p>
      <p className="mt-1 text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-ink-600">{note}</p>
    </div>
  );
}

export default async function DashboardPage() {
  const { db } = await requireStaff();
  const [{ data, error }, recent, followUps, papers] = await Promise.all([
    db.rpc("dashboard_stats"), listRecords<Shipment>(db, "shipments", { pageSize: "5" }), dueFollowUps(db), expiringPapers(db),
  ]);
  if (error) throw dbError(error);
  const stats = data as DashboardStats;
  return (
    <>
      <PageHeader title="Dashboard"><Link href="/shipments/new" className="btn btn-primary">New shipment</Link></PageHeader>
      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card self-start lg:row-span-2" aria-label="Shipments by status">
          <h2 className="mb-4">Shipments by status</h2>
          <BarList rows={SHIPMENT_STATUSES.map((s) => ({ name: label(s), value: stats.by_status[s], href: `/shipments?status=${s}` }))} />
        </section>
        <Tile name="Shipments this week" value={formatNumber(stats.shipments_this_week)} note="Booked since Monday" />
        <Tile name="Revenue this month" value={formatMoney(stats.revenue_this_month)} note="Delivered trips, before GST" />
        <section className="card self-start lg:col-span-3" aria-label="Reminders">
          <h2 className="mb-2">Reminders</h2>
          <p className="text-sm">
            {followUps.length} follow-up{followUps.length === 1 ? "" : "s"} due and {papers.length} paper{papers.length === 1 ? "" : "s"} expired or expiring in 30 days. <Link className="link" href="/reminders">Open reminders</Link>
          </p>
        </section>
        <section className="lg:col-span-2">
          <h2 className="mb-3">Latest shipments</h2>
          <ShipmentTable rows={recent.data} />
        </section>
      </div>
    </>
  );
}
