import { NextResponse } from "next/server";
import { getRecord, isId } from "@/lib/data";
import { todayInIndia } from "@/lib/format";
import { api, ApiError, dbError, notFound, readJson, STAFF, validate } from "@/lib/http";
import { paymentSchema } from "@/lib/schemas";

export const POST = api(STAFF, async ({ req, db, params }) => {
  if (!isId(params.id)) throw notFound("Invoice");
  const { paid_on } = validate(paymentSchema, await readJson(req));
  if (paid_on && paid_on > todayInIndia()) {
    throw new ApiError(422, "validation_error", "Please fix the fields below", { paid_on: "Payment date cannot be in the future" });
  }
  const { data, error } = await db.from("invoices").update({ paid_on }).eq("id", params.id).select("id").maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw notFound("Invoice");
  return NextResponse.json(await getRecord(db, "invoices", params.id));
});
