import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/http";

export const GET = api(["driver"], async ({ db }) => {
  const { data, error } = await db.rpc("driver_trips");
  if (error) throw dbError(error);
  return NextResponse.json({ data });
});
