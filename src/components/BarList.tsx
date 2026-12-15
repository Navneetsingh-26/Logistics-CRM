import Link from "next/link";

/** Horizontal bars. One colour, because every bar shows the same kind of number. */
export function BarList({ rows }: { rows: { name: string; value: number; text?: string; href?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="grid gap-3">
      {rows.map((row) => (
        <li key={row.name} title={`${row.name}: ${row.text ?? row.value}`} className="text-sm">
          <div className="mb-1 flex justify-between gap-3">
            {row.href ? <Link href={row.href} className="hover:underline">{row.name}</Link> : <span>{row.name}</span>}
            <span className="tabular-nums">{row.text ?? row.value}</span>
          </div>
          <div className="h-2 rounded-r bg-ink-100">
            <div className="h-2 rounded-r bg-[#2f7d63]" style={{ width: `${(row.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
