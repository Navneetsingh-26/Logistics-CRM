import { NextResponse } from "next/server";
import { DOCUMENT_BUCKET } from "@/lib/constants";
import { isId } from "@/lib/data";
import { api, ApiError, dbError, notFound, STAFF } from "@/lib/http";

/** Sends the browser to a private link that works for 60 seconds. */
export const GET = api(STAFF, async ({ db, params }) => {
  if (!isId(params.id)) throw notFound("Document");
  const { data, error } = await db.from("documents").select("path, file_name").eq("id", params.id).maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw notFound("Document");
  const { data: link, error: linkError } = await db.storage.from(DOCUMENT_BUCKET).createSignedUrl(data.path, 60, { download: data.file_name });
  if (linkError) throw new ApiError(502, "storage_error", "The file cannot be opened right now");
  return NextResponse.redirect(link.signedUrl, { status: 302, headers: { "Cache-Control": "no-store" } });
});
