import Link from "next/link";
import { listRecords, type Query } from "@/lib/data";
import { requireStaff } from "@/lib/auth";
import type { EntityName } from "@/lib/entities";
import type { Option } from "@/lib/fields";
import { isImportable } from "@/lib/importable";
import { Empty, PageHeader } from "./ui";

export type Column<T> = { header: string; cell: (row: T) => React.ReactNode; numeric?: boolean; wideOnly?: boolean };
export type Filter = { name: string; label: string; options: Option[] };

/** The list screen used by every table: search box, filters, table and paging. */
export async function ListPage<T extends { id: string }>({ entity, title, newLabel, query, columns, filters = [], actions }: {
  entity: EntityName; title: string; newLabel: string; query: Query; columns: Column<T>[]; filters?: Filter[]; actions?: React.ReactNode;
}) {
  const { db } = await requireStaff();
  const { data, page, pageSize, total } = await listRecords<T>(db, entity, query);
  const value = (name: string) => { const v = query[name]; return (Array.isArray(v) ? v[0] : v) ?? ""; };
  const isFiltered = Boolean(value("q") || filters.some((f) => value(f.name)));
  const pages = Math.max(1, Math.ceil(total / pageSize));

  const withFilters = (extra: Record<string, string>) => {
    const params = new URLSearchParams();
    for (const name of ["q", ...filters.map((f) => f.name)]) if (value(name)) params.set(name, value(name));
    for (const [name, v] of Object.entries(extra)) params.set(name, v);
    return params.toString();
  };
  const pageLink = (to: number) => `/${entity}?${withFilters({ page: String(to) })}`;
  const exportLink = (format: string) => `/api/export/${entity}?${withFilters({ format })}`;

  return (
    <>
      <PageHeader title={title}>
        {actions}
        <Link href={`/${entity}/new`} className="btn btn-primary">{newLabel}</Link>
      </PageHeader>

      <form role="search" className="mb-4 flex flex-wrap items-end gap-3">
        <label className="min-w-48 flex-1 text-sm font-medium">Search
          <input type="search" name="q" defaultValue={value("q")} className="input mt-1" />
        </label>
        {filters.map((filter) => (
          <label key={filter.name} className="text-sm font-medium">{filter.label}
            <select name={filter.name} defaultValue={value(filter.name)} className="input mt-1">
              <option value="">All</option>
              {filter.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
        ))}
        <button className="btn">Apply</button>
        {isFiltered && <Link href={`/${entity}`} className="btn">Clear</Link>}
      </form>

      {data.length === 0 ? (
        <Empty>{isFiltered ? "Nothing matches your search. Try fewer filters." : `No ${title.toLowerCase()} yet. Use “${newLabel}” to add the first one.`}</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>{columns.map((c) => <th key={c.header} scope="col" className={`${c.numeric ? "num" : ""} ${c.wideOnly ? "max-md:hidden" : ""}`}>{c.header}</th>)}</tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>{columns.map((c) => <td key={c.header} className={`${c.numeric ? "num" : ""} ${c.wideOnly ? "max-md:hidden" : ""}`}>{c.cell(row)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-600">
        <span>
          <span data-testid="total">{total} in total</span>
          {total > 0 && <> · Download <a className="link" href={exportLink("csv")} download>CSV</a> or <a className="link" href={exportLink("xlsx")} download>Excel</a></>}
          {isImportable(entity) && <> · <Link className="link" href={`/import/${entity}`}>Import a file</Link></>}
        </span>
        {pages > 1 && (
          <nav aria-label="Pages" className="flex items-center gap-3">
            {page > 1 && <Link className="btn" href={pageLink(page - 1)}>Previous</Link>}
            <span>Page {page} of {pages}</span>
            {page < pages && <Link className="btn" href={pageLink(page + 1)}>Next</Link>}
          </nav>
        )}
      </div>
    </>
  );
}
