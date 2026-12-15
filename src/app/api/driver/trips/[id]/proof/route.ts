import { NextResponse } from "next/server";
import { readUpload, saveDocument } from "@/lib/documents";
import { api, dbError, notFound } from "@/lib/http";

/** Proof of delivery: a photo or PDF for one of the driver's own trips. */
export const POST = api(["driver"], async ({ req, db, params }) => {
  const { data: isMine, error } = await db.rpc("is_my_trip", { p_shipment_id: params.id });
  if (error) throw dbError(error);
  if (!isMine) throw notFound("Trip");
  const { file, bytes } = await readUpload(req);
  return NextResponse.json(await saveDocument(db, params.id, "pod", file, bytes), { status: 201 });
});
