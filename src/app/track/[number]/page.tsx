import { TrackForm } from "@/components/TrackForm";
import { Badge } from "@/components/ui";
import { label } from "@/lib/constants";
import { formatDate, formatDateTime } from "@/lib/format";
import { trackShipment } from "@/lib/tracking";

export default async function Page({ params }: PageProps<"/track/[number]">) {
  const number = decodeURIComponent((await params).number);
  const shipment = await trackShipment(number);
  if (!shipment) {
    return (
      <>
        <p role="alert" className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">We cannot find this tracking number. Please check it and try again.</p>
        <TrackForm />
      </>
    );
  }
  return (
    <article className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="code text-lg">{shipment.tracking_number}</h1>
        <Badge value={shipment.status} />
      </div>
      <p className="mt-5 text-2xl font-semibold">{shipment.origin} → {shipment.destination}</p>
      <p className="mt-1 text-sm text-ink-600">
        {shipment.delivered_at ? `Delivered ${formatDateTime(shipment.delivered_at)}`
          : shipment.status === "cancelled" ? "This shipment was cancelled"
          : `Expected delivery ${formatDate(shipment.delivery_date)}`}
      </p>
      <h2 className="mt-7 mb-3">Progress</h2>
      <ol className="grid gap-3 border-l-2 border-ink-200 pl-4">
        {shipment.history.toReversed().map((step) => (
          <li key={step.changed_at + step.status} className="text-sm">
            <p className="font-medium">{label(step.status)}</p>
            <p className="text-xs text-ink-600">{formatDateTime(step.changed_at)}</p>
          </li>
        ))}
      </ol>
    </article>
  );
}
