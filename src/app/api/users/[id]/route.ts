import { NextResponse } from "next/server";
import { isId } from "@/lib/data";
import { ADMIN, api, dbError, notFound, readJson, validate } from "@/lib/http";
import { userChangeSchema } from "@/lib/schemas";

export const PATCH = api(ADMIN, async ({ req, db, params }) => {
  if (!isId(params.id)) throw notFound("User");
  const { role, driver_id } = validate(userChangeSchema, await readJson(req));
  const { error } = await db.rpc("admin_set_user", { p_user_id: params.id, p_role: role, p_driver_id: driver_id });
  if (error) throw dbError(error);
  return NextResponse.json({ id: params.id, role, driver_id });
});
