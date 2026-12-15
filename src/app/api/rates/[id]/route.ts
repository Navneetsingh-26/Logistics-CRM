import { NextResponse } from "next/server";
import { ADMIN, api, ApiError, dbError, notFound, readJson, validate } from "@/lib/http";
import { schemas } from "@/lib/schemas";

/** The id is the vehicle type, for example /api/rates/truck */
export const PATCH = api(ADMIN, async ({ req, db, params }) => {
  const values = validate(schemas.rates.update, await readJson(req));
  if (Object.keys(values).length === 0) throw new ApiError(422, "validation_error", "Send at least one field to change");
  const { data, error } = await db.from("rate_cards").update(values).eq("id", params.id).select("*").maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw notFound("Rate");
  return NextResponse.json(data);
});
