import { NextResponse } from "next/server";
import { ADMIN, api, dbError } from "@/lib/http";

export const GET = api(ADMIN, async ({ db }) => {
  const { data, error } = await db.from("profiles").select("id, email, full_name, role, created_at").order("created_at");
  if (error) throw dbError(error);
  return NextResponse.json({ data });
});
