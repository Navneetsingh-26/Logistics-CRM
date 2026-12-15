import { NextResponse } from "next/server";
import { DOCUMENT_KINDS } from "@/lib/constants";
import { getRecord } from "@/lib/data";
import { listDocuments, readUpload, saveDocument } from "@/lib/documents";
import { api, ApiError, STAFF } from "@/lib/http";

export const GET = api(STAFF, async ({ db, params }) => {
  await getRecord(db, "shipments", params.id);
  return NextResponse.json({ data: await listDocuments(db, params.id) });
});

/** multipart/form-data with "file" and "kind". */
export const POST = api(STAFF, async ({ req, db, params }) => {
  await getRecord(db, "shipments", params.id);
  const { form, file, bytes } = await readUpload(req);
  const kind = String(form.get("kind"));
  if (!(DOCUMENT_KINDS as readonly string[]).includes(kind)) {
    throw new ApiError(422, "validation_error", "Please fix the fields below", { kind: "Choose a document type" });
  }
  const { id } = await saveDocument(db, params.id, kind, file, bytes);
  return NextResponse.json((await listDocuments(db, params.id)).find((d) => d.id === id), { status: 201 });
});
