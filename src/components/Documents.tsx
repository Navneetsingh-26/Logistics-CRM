import { DOCUMENT_KINDS, label } from "@/lib/constants";
import { toOptions } from "@/lib/fields";
import { formatDateTime } from "@/lib/format";
import type { ShipmentDocument } from "@/lib/types";
import { DeleteButton } from "./DeleteButton";
import { UploadForm } from "./UploadForm";

export const DOCUMENT_TYPES = "image/jpeg,image/png,image/webp,application/pdf";

export function Documents({ shipmentId, rows, canDelete }: { shipmentId: string; rows: ShipmentDocument[]; canDelete: (d: ShipmentDocument) => boolean }) {
  return (
    <section className="card" aria-label="Documents">
      <h2 className="mb-3">Documents</h2>
      {rows.length === 0 ? <p className="mb-4 text-sm text-ink-600">No documents yet.</p> : (
        <ul className="mb-5 divide-y divide-ink-100">
          {rows.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <a className="link break-words" href={`/api/documents/${d.id}/file`}>{d.file_name}</a>
                <span className="block text-xs text-ink-600">{label(d.kind)}, {Math.max(1, Math.round(d.size_bytes / 1024))} KB, {formatDateTime(d.created_at)}</span>
              </span>
              {canDelete(d) && <DeleteButton url={`/api/documents/${d.id}`} name={d.file_name} />}
            </li>
          ))}
        </ul>
      )}
      <UploadForm url={`/api/shipments/${shipmentId}/documents`} label="File (PDF or photo, up to 4 MB)" accept={DOCUMENT_TYPES} kinds={toOptions(DOCUMENT_KINDS)} doneMessage="Document saved" />
    </section>
  );
}
