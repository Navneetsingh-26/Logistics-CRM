import { NextResponse } from "next/server";
import { api, dbError, readJson, STAFF, validate } from "@/lib/http";
import { calculateRate } from "@/lib/rates";
import { rateQuerySchema } from "@/lib/schemas";

export const POST = api(STAFF, async ({ req, db }) => {
  const { vehicle_type, distance_km, weight_kg } = validate(rateQuerySchema, await readJson(req));
  const { data, error } = await db.from("rate_cards").select("*").eq("id", vehicle_type).single();
  if (error) throw dbError(error);
  return NextResponse.json(calculateRate(data, distance_km, weight_kg));
});
