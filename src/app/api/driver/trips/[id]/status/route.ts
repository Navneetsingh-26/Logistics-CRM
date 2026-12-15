import { after, NextResponse } from "next/server";
import { isId } from "@/lib/data";
import { api, dbError, notFound, readJson, validate } from "@/lib/http";
import { notifyStatusChange } from "@/lib/notify";
import { statusChangeSchema } from "@/lib/schemas";

export const POST = api(["driver"], async ({ req, db, params }) => {
  if (!isId(params.id)) throw notFound("Trip");
  const { status, note } = validate(statusChangeSchema, await readJson(req));
  const { data, error } = await db.rpc("driver_set_status", { p_shipment_id: params.id, p_status: status, p_note: note });
  if (error) throw dbError(error);
  after(() => notifyStatusChange(data));
  return NextResponse.json({ id: params.id, status });
});
