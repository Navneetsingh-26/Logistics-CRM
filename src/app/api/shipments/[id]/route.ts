import { DOCUMENT_BUCKET } from "@/lib/constants";
import { itemRoutes } from "@/lib/crud";

// Deleting a shipment also deletes its document rows, so remove the files too.
export const { GET, PATCH, DELETE } = itemRoutes("shipments", async (db, id) => {
  const { data } = await db.from("documents").select("path").eq("shipment_id", id);
  const paths = (data ?? []).map((d) => d.path);
  return async () => {
    if (paths.length) await db.storage.from(DOCUMENT_BUCKET).remove(paths);
  };
});
