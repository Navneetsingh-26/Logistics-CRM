import { NextResponse } from "next/server";
import { getRecord, isId } from "@/lib/data";
import { api, dbError, notFound, readJson, STAFF, validate } from "@/lib/http";
import { quoteStatusSchema } from "@/lib/schemas";

export const POST = api(STAFF, async ({ req, db, params }) => {
  if (!isId(params.id)) throw notFound("Quote");
  const { status } = validate(quoteStatusSchema, await readJson(req));
  const { data, error } = await db.from("quotes").update({ status }).eq("id", params.id).select("id").maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw notFound("Quote");
  return NextResponse.json(await getRecord(db, "quotes", params.id));
});
