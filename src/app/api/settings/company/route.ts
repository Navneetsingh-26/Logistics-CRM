import { NextResponse } from "next/server";
import { ADMIN, api, ApiError, dbError, readJson, STAFF, validate } from "@/lib/http";
import { schemas } from "@/lib/schemas";

export const GET = api(STAFF, async ({ db }) => {
  const { data, error } = await db.from("company_settings").select("*").single();
  if (error) throw dbError(error);
  return NextResponse.json(data);
});

export const PATCH = api(ADMIN, async ({ req, db }) => {
  const body = await readJson(req);
  const parsed = validate(schemas.settings.update, body) as Record<string, unknown>;
  const values = Object.fromEntries(Object.entries(parsed).filter(([key]) => key in (body as object)));
  if (Object.keys(values).length === 0) throw new ApiError(422, "validation_error", "Send at least one field to change");
  const { data, error } = await db.from("company_settings").update(values).eq("id", "company").select("*").single();
  if (error) throw dbError(error);
  return NextResponse.json(data);
});
