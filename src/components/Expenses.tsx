import Link from "next/link";
import { label } from "@/lib/constants";
import { formFields } from "@/lib/fields";
import { formatDate, formatMoney, todayInIndia } from "@/lib/format";
import type { Expense } from "@/lib/types";
import { DeleteButton } from "./DeleteButton";
import { RecordForm } from "./RecordForm";

export function Expenses({ shipmentId, price, rows, isAdmin }: { shipmentId: string; price: number; rows: Expense[]; isAdmin: boolean }) {
  const spent = rows.reduce((sum, e) => sum + e.amount, 0);
  const profit = price - spent;
  return (
    <section className="card" aria-label="Expenses and profit">
      <h2 className="mb-3">Expenses and profit</h2>
      {rows.length > 0 && (
        <ul className="mb-4 divide-y divide-ink-100 text-sm">
          {rows.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
              <span>{label(e.category)}<span className="block text-xs text-ink-600">{formatDate(e.spent_on)}{e.notes && `, ${e.notes}`}</span></span>
              <span className="flex items-center gap-3">
                <span className="tabular-nums">{formatMoney(e.amount)}</span>
                <Link className="btn" href={`/expenses/${e.id}/edit`} aria-label={`Edit ${label(e.category)} expense`}>Edit</Link>
                {isAdmin && <DeleteButton url={`/api/expenses/${e.id}`} name={`${label(e.category)} expense`} />}
              </span>
            </li>
          ))}
        </ul>
      )}
      <dl className="mb-5 grid gap-1 text-sm">
        <div className="flex justify-between"><dt>Price before GST</dt><dd className="tabular-nums">{formatMoney(price)}</dd></div>
        <div className="flex justify-between"><dt>Expenses</dt><dd className="tabular-nums">{formatMoney(spent)}</dd></div>
        <div className="flex justify-between border-t border-ink-200 pt-2 font-semibold">
          <dt>{profit < 0 ? "Loss" : "Profit"}</dt><dd className={`tabular-nums ${profit < 0 ? "text-red-700" : ""}`} data-testid="profit">{formatMoney(Math.abs(profit))}</dd>
        </div>
      </dl>
      <details>
        <summary className="link mb-3 cursor-pointer text-sm">Add an expense</summary>
        {/* The key changes after each save, which gives an empty form again. */}
        <RecordForm key={rows.length} entity="expenses" fields={formFields.expenses()} values={{ shipment_id: shipmentId, spent_on: todayInIndia() }}
          returnTo={`/shipments/${shipmentId}`} submitLabel="Add expense" noCancel />
      </details>
    </section>
  );
}
