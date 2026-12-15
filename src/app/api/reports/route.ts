import { NextResponse } from "next/server";
import { api, dbError, STAFF, validate } from "@/lib/http";
import { reportQuerySchema } from "@/lib/schemas";

/** /api/reports?from=2026-04-01&to=2026-04-30 */
export const GET = api(STAFF, async ({ req, db }) => {
  const { from, to } = validate(reportQuerySchema, Object.fromEntries(req.nextUrl.searchParams));
  const { data, error } = await db.rpc("business_report", { p_from: from, p_to: to });
  if (error) throw dbError(error);
  return NextResponse.json(data);
});
