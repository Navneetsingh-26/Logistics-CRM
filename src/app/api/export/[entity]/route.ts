import { listRecords } from "@/lib/data";
import { todayInIndia } from "@/lib/format";
import { api, ApiError, notFound, STAFF } from "@/lib/http";
import { isExportable } from "@/lib/importable";
import { toCsv, toXlsx } from "@/lib/sheets";

const PAGE = 1000; // Supabase returns at most 1000 rows per request
const MAX_ROWS = 10_000;

/** /api/export/customers?format=csv — also accepts the same search and filters as the list. */
export const GET = api(STAFF, async ({ req, db, params }) => {
  if (!isExportable(params.entity)) throw notFound("Export");
  const query = Object.fromEntries(req.nextUrl.searchParams);
  const format = query.format ?? "csv";
  if (format !== "csv" && format !== "xlsx") throw new ApiError(422, "validation_error", "Format must be csv or xlsx");

  const rows: Record<string, unknown>[] = [];
  for (let page = 1; ; page++) {
    const result = await listRecords(db, params.entity, { ...query, page: String(page), pageSize: String(PAGE) }, PAGE);
    if (result.total > MAX_ROWS) throw new ApiError(422, "too_many_rows", `This would export more than ${MAX_ROWS} rows. Use a filter first.`);
    rows.push(...result.data);
    if (rows.length >= result.total || result.data.length === 0) break;
  }

  const body = format === "csv" ? toCsv(params.entity, rows) : await toXlsx(params.entity, rows);
  return new Response(body as BodyInit, {
    headers: {
      "Content-Type": format === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${params.entity}-${todayInIndia()}.${format}"`,
      "Cache-Control": "private, no-store",
    },
  });
});
