import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { Shipment } from "@/lib/types";
import { Badge, Empty } from "./ui";

/** Short shipment list for use inside other pages. */
export function ShipmentTable({ rows }: { rows: Shipment[] }) {
  if (rows.length === 0) return <Empty>No shipments yet.</Empty>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th scope="col">Tracking number</th><th scope="col">Route</th><th scope="col" className="max-md:hidden">Delivery date</th><th scope="col">Status</th></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <td><Link className="link code" href={`/shipments/${s.id}`}>{s.tracking_number}</Link></td>
              <td>{s.origin} → {s.destination}</td>
              <td className="max-md:hidden">{formatDate(s.delivery_date)}</td>
              <td><Badge value={s.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
