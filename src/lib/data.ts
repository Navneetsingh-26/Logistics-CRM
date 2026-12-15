import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { entities, type EntityName } from "./entities";
import { ApiError, dbError, notFound } from "./http";

export type ListResult<T> = { data: T[]; page: number; pageSize: number; total: number };
export type Query = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const wholeNumber = (v: string | undefined, fallback: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, max) : fallback;
};

// Remove characters that have a meaning inside a PostgREST filter or LIKE pattern.
const cleanSearch = (q: string) => q.replace(/["\\%*]/g, " ").trim().slice(0, 100);

/** Search + filter + page. Used by list pages, GET endpoints and exports. */
export async function listRecords<T = Record<string, unknown>>(
  db: SupabaseClient, name: EntityName, query: Query = {}, maxPageSize = 100,
): Promise<ListResult<T>> {
  const entity = entities[name];
  const page = wholeNumber(first(query.page), 1, 100_000);
  const pageSize = wholeNumber(first(query.pageSize), 20, maxPageSize);

  let request = db.from(entity.source).select(entity.select, { count: "exact" });

  for (const column of entity.filters) {
    const value = first(query[column]);
    if (value) request = request.eq(column, value);
  }

  const q = cleanSearch(first(query.q) ?? "");
  if (q) {
    const parts = entity.search.map((column) => `${column}.ilike."%${q}%"`);
    if (entity.searchCustomer) {
      const { data } = await db.from("customers").select("id").ilike("company", `%${q}%`).limit(100);
      if (data?.length) parts.push(`customer_id.in.(${data.map((c) => c.id).join(",")})`);
    }
    request = request.or(parts.join(","));
  }

  const from = (page - 1) * pageSize;
  const { data, count, error } = await request
    .order(entity.sort.column, { ascending: entity.sort.ascending })
    .order("id") // keeps pages stable when two rows have the same sort value
    .range(from, from + pageSize - 1);

  // A page past the end is not an error, it is just empty.
  if (error?.code === "PGRST103") return { data: [], page, pageSize, total: count ?? 0 };
  if (error) throw dbError(error);
  return { data: data as T[], page, pageSize, total: count ?? 0 };
}

export const isId = (id: string) => z.uuid().safeParse(id).success;

export async function getRecord<T = Record<string, unknown>>(db: SupabaseClient, name: EntityName, id: string): Promise<T> {
  if (!isId(id)) throw notFound();
  const { data, error } = await db.from(entities[name].source).select(entities[name].select).eq("id", id).maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw notFound();
  return data as T;
}

/** For pages: returns null instead of throwing when the record is missing. */
export async function findRecord<T>(db: SupabaseClient, name: EntityName, id: string): Promise<T | null> {
  try {
    return await getRecord<T>(db, name, id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Options for a <select>, e.g. all customers. */
export async function loadOptions(db: SupabaseClient, table: string, labelColumn: string) {
  const { data, error } = await db.from(table).select(`id, ${labelColumn}`).order(labelColumn).limit(1000);
  if (error) throw dbError(error);
  return (data as unknown as Record<string, string>[]).map((row) => ({ value: row.id, label: row[labelColumn] }));
}
