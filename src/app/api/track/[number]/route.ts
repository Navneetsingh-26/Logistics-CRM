import { NextResponse } from "next/server";
import { notFound, publicApi } from "@/lib/http";
import { trackShipment } from "@/lib/tracking";

export const GET = publicApi(async ({ params }) => {
  const shipment = await trackShipment(params.number);
  if (!shipment) throw notFound("Shipment");
  return NextResponse.json(shipment);
});
