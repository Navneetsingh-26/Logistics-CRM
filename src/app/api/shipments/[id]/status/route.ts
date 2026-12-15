import { after, NextResponse } from "next/server";
import { getRecord, isId } from "@/lib/data";
import { api, dbError, notFound, readJson, STAFF, validate } from "@/lib/http";
import { notifyStatusChange } from "@/lib/notify";
import { statusChangeSchema } from "@/lib/schemas";
import type { Shipment } from "@/lib/types";

export const POST = api(STAFF, async ({ req, db, params }) => {
  if (!isId(params.id)) throw notFound("Shipment");
  const { status, note } = validate(statusChangeSchema, await readJson(req));
  const { error } = await db.rpc("set_shipment_status", { p_shipment_id: params.id, p_status: status, p_note: note });
  if (error) throw dbError(error);
  const shipment = await getRecord<Shipment>(db, "shipments", params.id);
  const { data: customer } = await db.from("customers").select("email").eq("id", shipment.customer_id).single();
  after(() => notifyStatusChange({ tracking_number: shipment.tracking_number, status, customer_email: customer?.email ?? null }));
  return NextResponse.json(shipment);
});
