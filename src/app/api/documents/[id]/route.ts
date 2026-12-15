import { DOCUMENT_BUCKET } from "@/lib/constants";
import { isId } from "@/lib/data";
import { api, ApiError, dbError, notFound, STAFF } from "@/lib/http";

/** An admin can delete any document. Staff can delete only what they uploaded (the database checks this). */
export const DELETE = api(STAFF, async ({ db, params }) => {
  if (!isId(params.id)) throw notFound("Document");
  const { data: existing } = await db.from("documents").select("id").eq("id", params.id).maybeSingle();
  if (!existing) throw notFound("Document");
  const { data, error } = await db.from("documents").delete().eq("id", params.id).select("path").maybeSingle();
  if (error) throw dbError(error);
  if (!data) throw new ApiError(403, "forbidden", "Only an admin or the person who uploaded it can delete this document");
  const { error: fileError } = await db.storage.from(DOCUMENT_BUCKET).remove([data.path]);
  if (fileError) console.error("File was not removed from storage", fileError.message);
  return new Response(null, { status: 204 });
});
