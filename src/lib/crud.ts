import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getRecord, isId, listRecords } from "./data";
import type { EntityName } from "./entities";
import { ADMIN, api, ApiError, dbError, notFound, readJson, STAFF, validate } from "./http";
import { schemas } from "./schemas";

/** GET (list) and POST (create) for one table. */
export function collectionRoutes(name: EntityName) {
  return {
    GET: api(STAFF, async ({ req, db }) =>
      NextResponse.json(await listRecords(db, name, Object.fromEntries(req.nextUrl.searchParams)))),

    POST: api(STAFF, async ({ req, db }) => {
      const values = validate(schemas[name].create, await readJson(req)) as Record<string, unknown>;
      const { data, error } = await db.from(name).insert(values).select("id").single();
      if (error) throw dbError(error);
      return NextResponse.json(await getRecord(db, name, data.id), {
        status: 201, headers: { Location: `/api/${name}/${data.id}` },
      });
    }),
  };
}

/** Runs just before a record is deleted. The function it returns runs after a successful delete. */
type DeleteHook = (db: SupabaseClient, id: string) => Promise<() => Promise<void>>;

/** GET, PATCH (edit) and DELETE for one record. */
export function itemRoutes(name: EntityName, onDelete?: DeleteHook) {
  return {
    GET: api(STAFF, async ({ db, params }) => NextResponse.json(await getRecord(db, name, params.id))),

    PATCH: api(STAFF, async ({ req, db, params }) => {
      if (!isId(params.id)) throw notFound();
      const body = await readJson(req);
      const parsed = validate(schemas[name].update, body) as Record<string, unknown>;
      // Only change the fields that were really sent.
      const values = Object.fromEntries(Object.entries(parsed).filter(([key]) => key in (body as object)));
      if (Object.keys(values).length === 0) throw new ApiError(422, "validation_error", "Send at least one field to change");

      const { data, error } = await db.from(name).update(values).eq("id", params.id).select("id").maybeSingle();
      if (error) throw dbError(error);
      if (!data) throw notFound();
      return NextResponse.json(await getRecord(db, name, params.id));
    }),

    DELETE: api(ADMIN, async ({ db, params }) => {
      if (!isId(params.id)) throw notFound();
      const afterDelete = await onDelete?.(db, params.id);
      const { data, error } = await db.from(name).delete().eq("id", params.id).select("id").maybeSingle();
      if (error) throw dbError(error);
      if (!data) throw notFound();
      await afterDelete?.();
      return new Response(null, { status: 204 });
    }),
  };
}
