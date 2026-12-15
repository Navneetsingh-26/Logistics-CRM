import { NextResponse } from "next/server";
import { readUpload } from "@/lib/documents";
import { api, dbError, notFound, STAFF } from "@/lib/http";
import { isImportable } from "@/lib/importable";
import { parseImport } from "@/lib/sheets";

/** multipart/form-data with "file" (.csv or .xlsx, up to 1 MB). All rows are saved, or none. */
export const POST = api(STAFF, async ({ req, db, params }) => {
  if (!isImportable(params.entity)) throw notFound("Import");
  const { bytes } = await readUpload(req, 1024 * 1024);
  const records = await parseImport(params.entity, bytes);
  const { error } = await db.from(params.entity).insert(records);
  if (error) throw dbError(error);
  return NextResponse.json({ imported: records.length }, { status: 201 });
});
