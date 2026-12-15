import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { DOCUMENT_BUCKET, MAX_FILE_BYTES } from "./constants";
import { ApiError, dbError } from "./http";
import type { ShipmentDocument } from "./types";

const COLUMNS = "id, shipment_id, kind, file_name, mime_type, size_bytes, uploaded_by, created_at";

export async function listDocuments(db: SupabaseClient, shipmentId: string): Promise<ShipmentDocument[]> {
  const { data, error } = await db.from("documents").select(COLUMNS).eq("shipment_id", shipmentId).order("created_at");
  if (error) throw dbError(error);
  return data;
}

/** Looks at the first bytes of the file. The name and the type sent by a browser can be faked. */
export function detectType(bytes: Uint8Array): { mime: string; extension: string } | null {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (text(0, 5) === "%PDF-") return { mime: "application/pdf", extension: "pdf" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", extension: "jpg" };
  if (text(1, 4) === "PNG" && bytes[0] === 0x89) return { mime: "image/png", extension: "png" };
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return { mime: "image/webp", extension: "webp" };
  return null;
}

/** Reads one uploaded file from a form, and refuses big files before reading them. */
export async function readUpload(req: NextRequest, maxBytes = MAX_FILE_BYTES): Promise<{ form: FormData; file: File; bytes: Uint8Array }> {
  const tooBig = new ApiError(413, "file_too_large", `The file is too large. The limit is ${maxBytes / 1024 / 1024} MB.`);
  if (Number(req.headers.get("content-length") ?? 0) > maxBytes + 10_000) throw tooBig;
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError(400, "invalid_form", "Send the file as multipart/form-data");
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    throw new ApiError(422, "validation_error", "Please fix the fields below", { file: "Choose a file" });
  }
  if (file.size > maxBytes) throw tooBig;
  return { form, file, bytes: new Uint8Array(await file.arrayBuffer()) };
}

/** Puts the file in private storage, then saves a row that points to it. */
export async function saveDocument(db: SupabaseClient, shipmentId: string, kind: string, file: File, bytes: Uint8Array): Promise<{ id: string }> {
  const type = detectType(bytes);
  if (!type) throw new ApiError(415, "unsupported_file", "Only PDF, JPG, PNG and WebP files are allowed");

  const id = crypto.randomUUID();
  const path = `${shipmentId}/${id}.${type.extension}`;
  const { error: uploadError } = await db.storage.from(DOCUMENT_BUCKET).upload(path, bytes, { contentType: type.mime });
  if (uploadError) {
    console.error("Upload failed", uploadError.message);
    throw new ApiError(502, "upload_failed", "The file could not be saved. Please try again.");
  }
  const { error } = await db.from("documents").insert({
    id, shipment_id: shipmentId, kind, path, file_name: file.name.slice(0, 200) || `file.${type.extension}`, mime_type: type.mime, size_bytes: bytes.length,
  });
  if (error) {
    await db.storage.from(DOCUMENT_BUCKET).remove([path]); // do not leave a file nobody can find
    throw dbError(error);
  }
  return { id };
}
