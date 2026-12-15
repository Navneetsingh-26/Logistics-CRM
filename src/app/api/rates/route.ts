import { NextResponse } from "next/server";
import { api, dbError, STAFF } from "@/lib/http";

export const GET = api(STAFF, async ({ db }) => {
  const { data, error } = await db.from("rate_cards").select("*").order("base_fare");
  if (error) throw dbError(error);
  return NextResponse.json({ data });
});
