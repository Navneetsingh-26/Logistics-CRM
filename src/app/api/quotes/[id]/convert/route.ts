import { NextResponse } from "next/server";
import { getRecord, isId } from "@/lib/data";
import { api, dbError, notFound, STAFF } from "@/lib/http";

/** Turns an accepted quote into a shipment and returns the new shipment. */
export const POST = api(STAFF, async ({ db, params }) => {
  if (!isId(params.id)) throw notFound("Quote");
  const { data: shipmentId, error } = await db.rpc("convert_quote", { p_quote_id: params.id });
  if (error) throw dbError(error);
  return NextResponse.json(await getRecord(db, "shipments", shipmentId), {
    status: 201, headers: { Location: `/api/shipments/${shipmentId}` },
  });
});
