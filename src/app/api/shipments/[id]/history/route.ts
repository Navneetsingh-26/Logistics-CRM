import { NextResponse } from "next/server";
import { getRecord } from "@/lib/data";
import { api, dbError, STAFF } from "@/lib/http";

export const GET = api(STAFF, async ({ db, params }) => {
  await getRecord(db, "shipments", params.id); // 404 if it does not exist
  const { data, error } = await db
    .from("shipment_status_history")
    .select("id, status, note, changed_at")
    .eq("shipment_id", params.id)
    .order("id");
  if (error) throw dbError(error);
  return NextResponse.json({ data });
});
