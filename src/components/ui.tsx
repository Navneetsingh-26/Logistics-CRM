import Link from "next/link";
import { label } from "@/lib/constants";

const GREY = "bg-ink-100 text-ink-800", BLUE = "bg-sky-100 text-sky-900", AMBER = "bg-amber-100 text-amber-900";
const GREEN = "bg-emerald-100 text-emerald-900", RED = "bg-red-100 text-red-900";
const TONES: Record<string, string> = {
  booked: GREY, picked_up: BLUE, in_transit: AMBER, delivered: GREEN, cancelled: RED,
  available: GREEN, on_trip: AMBER, off_duty: GREY,
  new_lead: BLUE, quote_sent: AMBER, won: GREEN, lost: GREY,
  draft: GREY, sent: AMBER, accepted: GREEN, rejected: RED,
  paid: GREEN, unpaid: AMBER, overdue: RED, expired: RED, expiring: AMBER,
};

export function Badge({ value }: { value: string }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONES[value] ?? GREY}`}>{label(value)}</span>;
}

export function PageHeader({ title, children, back }: { title: React.ReactNode; children?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-5">
      {back && <Link href={back.href} className="link text-sm">← {back.label}</Link>}
      <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
        <h1>{title}</h1>
        {children && <div className="flex flex-wrap gap-3">{children}</div>}
      </div>
    </div>
  );
}

/** Label and value pairs on a detail page. */
export function Details({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map(([name, value]) => (
        <div key={name}>
          <dt className="text-xs text-ink-600">{name}</dt>
          <dd className="mt-0.5 text-sm break-words whitespace-pre-line">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed border-ink-400 px-5 py-10 text-center text-sm text-ink-600">{children}</p>;
}
