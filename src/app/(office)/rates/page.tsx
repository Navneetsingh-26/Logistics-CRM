import Link from "next/link";
import { RateCalculator } from "@/components/RateCalculator";
import { PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { label } from "@/lib/constants";
import { formatMoney } from "@/lib/format";
import { dbError } from "@/lib/http";
import type { RateCard } from "@/lib/types";

export const metadata = { title: "Rate calculator" };

export default async function Page() {
  const { db, isAdmin } = await requireStaff();
  const { data, error } = await db.from("rate_cards").select("*").order("base_fare").returns<RateCard[]>();
  if (error) throw dbError(error);
  return (
    <>
      <PageHeader title="Rate calculator" />
      <RateCalculator />
      <h2 className="mt-8 mb-1">Rates</h2>
      <p className="mb-3 text-sm text-ink-600">Price = base fare + distance + weight, but never less than the minimum. {isAdmin ? "Change these example rates to your own." : "Only an admin can change them."}</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th scope="col">Vehicle type</th><th scope="col" className="num">Base fare</th><th scope="col" className="num">Per km</th><th scope="col" className="num">Per kg</th><th scope="col" className="num">Minimum</th>{isAdmin && <th scope="col"><span className="sr-only">Actions</span></th>}</tr></thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.id}>
                <td>{label(r.id)}</td><td className="num">{formatMoney(r.base_fare)}</td><td className="num">{formatMoney(r.per_km)}</td><td className="num">{formatMoney(r.per_kg)}</td><td className="num">{formatMoney(r.minimum_price)}</td>
                {isAdmin && <td><Link className="link" href={`/rates/${r.id}/edit`} aria-label={`Edit ${label(r.id)} rate`}>Edit</Link></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
