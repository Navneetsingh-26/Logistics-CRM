import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { loadUser, type AppUser } from "./auth";
import type { Role } from "./constants";
import { fieldErrors } from "./schemas";
import { supabaseAnonymous, supabaseFromCookies, supabaseFromToken } from "./supabase";

/** Throw this anywhere in an API route to send a clean JSON error. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound = (what = "Record") => new ApiError(404, "not_found", `${what} not found`);

/** Database CHECK name -> the form field and the message to show. */
const CHECKS: Record<string, [field: string, message: string]> = {
  delivery_after_pickup: ["delivery_date", "Delivery date cannot be before pickup date"],
  quote_for_someone: ["customer_id", "Choose a customer or a lead"],
  due_after_issue: ["due_date", "Due date cannot be before issue date"],
  not_issued_in_future: ["issue_date", "Issue date cannot be in the future"],
  paid_after_issue: ["paid_on", "Payment date cannot be before the issue date"],
};

/** Database UNIQUE rule name -> the form field and the message to show. */
const UNIQUE: Record<string, [field: string, message: string]> = {
  vehicles_vehicle_number_key: ["vehicle_number", "This vehicle number is already used"],
  drivers_license_number_key: ["license_number", "This licence number is already used"],
  invoices_shipment_id_key: ["shipment_id", "This shipment already has an invoice"],
};

const findRule = (rules: typeof CHECKS, error: PostgrestError) =>
  Object.entries(rules).find(([name]) => error.message.includes(`"${name}"`))?.[1] ?? [];

/** Database error -> HTTP error, without showing raw SQL details to the caller. */
export function dbError(error: PostgrestError): ApiError {
  switch (error.code) {
    case "23505": {
      const [field, message] = findRule(UNIQUE, error);
      return new ApiError(409, "duplicate", message ?? "This record already exists", field ? { [field]: message! } : undefined);
    }
    case "23503":
      return error.message.startsWith("update or delete")
        ? new ApiError(409, "in_use", "This record is used by other records, so it cannot be deleted")
        : new ApiError(422, "validation_error", "A linked record does not exist");
    case "23514": {
      const [field, message] = findRule(CHECKS, error);
      return new ApiError(422, "validation_error", message ?? "A value is not allowed", field ? { [field]: message! } : undefined);
    }
    case "22P02":
    case "22003":
    case "22007":
      return new ApiError(422, "validation_error", "A value has the wrong format");
    case "P0409": // raised by our own SQL functions, message is safe to show
      return new ApiError(409, "conflict", error.message);
    case "P0404":
    case "PGRST116":
      return notFound();
    case "42501":
      return new ApiError(403, "forbidden", "You are not allowed to do this");
    default:
      console.error("Database error", error.code, error.message);
      return new ApiError(500, "server_error", "Something went wrong on the server");
  }
}

export async function readJson(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, "invalid_json", "The request body is not valid JSON");
  }
}

export function validate<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiError(422, "validation_error", "Please fix the fields below", fieldErrors(result.error));
  }
  return result.data;
}

export type Params = Record<string, string>;
export type ApiContext = { req: NextRequest; params: Params; db: SupabaseClient; user: AppUser };
type NextContext = { params: Promise<Params> };

function toResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    const { status, code, message, fields } = error;
    return NextResponse.json({ error: { code, message, ...(fields && { fields }) } }, { status });
  }
  console.error(error);
  return NextResponse.json({ error: { code: "server_error", message: "Something went wrong on the server" } }, { status: 500 });
}

/** Another website must not be able to use the visitor's login cookie (CSRF). */
export function checkOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (req.method === "GET" || !origin) return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost = "";
  try { originHost = new URL(origin).host; } catch { /* "null" or junk */ }
  if (originHost !== host) throw new ApiError(403, "bad_origin", "This request came from another website");
}

/**
 * Wraps an API route: checks login (401), checks role (403), turns errors into JSON.
 * Works with the login cookie (browser) or a Bearer token (Postman, tests, scripts).
 */
export function api(roles: Role[], handler: (ctx: ApiContext) => Promise<Response>) {
  return async (req: NextRequest, ctx: NextContext): Promise<Response> => {
    try {
      const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
      if (!token) checkOrigin(req);
      const db = token ? supabaseFromToken(token) : await supabaseFromCookies();
      const user = await loadUser(db, token);
      if (!user) throw new ApiError(401, "unauthenticated", "Please log in first");
      if (!roles.includes(user.role)) throw new ApiError(403, "forbidden", "You are not allowed to do this");
      return await handler({ req, params: await ctx.params, db, user });
    } catch (error) {
      return toResponse(error);
    }
  };
}

/** Same wrapper for routes that need no login. */
export function publicApi(handler: (ctx: Omit<ApiContext, "user">) => Promise<Response>) {
  return async (req: NextRequest, ctx: NextContext): Promise<Response> => {
    try {
      return await handler({ req, params: await ctx.params, db: supabaseAnonymous() });
    } catch (error) {
      return toResponse(error);
    }
  };
}

export const STAFF: Role[] = ["staff", "admin"];
export const ADMIN: Role[] = ["admin"];
