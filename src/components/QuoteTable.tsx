import Link from "next/link";
import { formatMoney } from "@/lib/format";
import type { Quote } from "@/lib/types";
import { Badge, Empty } from "./ui";

/** Short quote list for use inside other pages. */
export function QuoteTable({ rows }: { rows: Quote[] }) {
  if (rows.length === 0) return <Empty>No quotes yet.</Empty>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th scope="col">Quote</th><th scope="col">Route</th><th scope="col" className="num">Price</th><th scope="col">Status</th></tr></thead>
        <tbody>
          {rows.map((q) => (
            <tr key={q.id}>
              <td><Link className="link code" href={`/quotes/${q.id}`}>{q.quote_number}</Link></td>
              <td>{q.origin} → {q.destination}</td>
              <td className="num">{formatMoney(q.price)}</td>
              <td><Badge value={q.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
