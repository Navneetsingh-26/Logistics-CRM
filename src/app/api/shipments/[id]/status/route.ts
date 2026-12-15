import { NextResponse } from "next/server";
import { getRecord, isId } from "@/lib/data";
import { api, dbError, notFound, readJson, STAFF, validate } from "@/lib/http";
import { statusChangeSchema } from "@/lib/schemas";

export const POST = api(STAFF, async ({ req, db, params }) => {
  if (!isId(params.id)) throw notFound("Shipment");
  const { status, note } = validate(statusChangeSchema, await readJson(req));
  const { error } = await db.rpc("set_shipment_status", { p_shipment_id: params.id, p_status: status, p_note: note });
  if (error) throw dbError(error);
  return NextResponse.json(await getRecord(db, "shipments", params.id));
});
