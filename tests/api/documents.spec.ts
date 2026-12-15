import { expect, test } from "../support/fixtures";
import { PDF, PNG, upload } from "../support/files";
import { directDb, superDb } from "../support/supabase";
import { testUsers } from "../support/users";

test("upload, list, download and delete a document @smoke", async ({ staffApi, adminApi, data }) => {
  const { id } = await data.shipment();
  const res = await staffApi.post(`/api/shipments/${id}/documents`, { multipart: { kind: "eway_bill", file: upload("e-way bill.pdf", PDF) } });
  expect(res.status(), await res.text()).toBe(201);
  const document = await res.json();
  expect(document).toMatchObject({ kind: "eway_bill", file_name: "e-way bill.pdf", mime_type: "application/pdf", size_bytes: PDF.length });

  const file = await staffApi.get(`/api/documents/${document.id}/file`);
  expect(await file.body()).toEqual(PDF);

  expect((await adminApi.delete(`/api/documents/${document.id}`)).status()).toBe(204);
  expect((await (await staffApi.get(`/api/shipments/${id}/documents`)).json()).data).toEqual([]);
});

test("a fake or unsupported file is refused, whatever its name says", async ({ staffApi, data }) => {
  const { id } = await data.shipment();
  const post = (file: ReturnType<typeof upload>, kind = "lr") => staffApi.post(`/api/shipments/${id}/documents`, { multipart: { kind, file } });
  expect((await post(upload("photo.png", Buffer.from("<script>alert(1)</script>"), "image/png"))).status()).toBe(415);
  expect((await post(upload("big.pdf", Buffer.concat([PDF, Buffer.alloc(4 * 1024 * 1024)])))).status()).toBe(413);
  expect((await post(upload("empty.pdf", Buffer.alloc(0)))).status()).toBe(422);
  expect((await post(upload("ok.pdf", PDF), "passport")).status()).toBe(422);
});

test("files are private", async ({ staffApi, guestApi, driverApi, data }) => {
  const { id } = await data.shipment();
  const { id: documentId } = await (await staffApi.post(`/api/shipments/${id}/documents`, { multipart: { kind: "lr", file: upload("lr.png", PNG) } })).json();
  expect((await guestApi.get(`/api/documents/${documentId}/file`)).status()).toBe(401);
  expect((await driverApi.get(`/api/documents/${documentId}/file`)).status()).toBe(403);

  // Directly in Supabase Storage, without our API.
  const { data: row } = await superDb.from("documents").select("path").eq("id", documentId).single();
  for (const login of [undefined, testUsers().pending, testUsers().driver]) {
    const bucket = (await directDb(login)).storage.from("shipment-documents");
    expect((await bucket.download(row!.path)).data).toBeNull();
    expect((await bucket.upload(`${id}/x.png`, PNG, { contentType: "image/png" })).error).not.toBeNull();
  }
});

test("staff can delete only their own uploads", async ({ staffApi, adminApi, data }) => {
  const { id } = await data.shipment();
  const post = async (api: typeof staffApi) => (await (await api.post(`/api/shipments/${id}/documents`, { multipart: { kind: "other", file: upload("a.pdf", PDF) } })).json()).id;
  const [byAdmin, byStaff] = [await post(adminApi), await post(staffApi)];
  expect((await staffApi.delete(`/api/documents/${byAdmin}`)).status()).toBe(403);
  expect((await staffApi.delete(`/api/documents/${byStaff}`)).status()).toBe(204);
});

test("deleting a shipment also removes its files from storage", async ({ adminApi, data }) => {
  const { id } = await data.shipment();
  await adminApi.post(`/api/shipments/${id}/documents`, { multipart: { kind: "pod", file: upload("a.pdf", PDF) } });
  const files = async () => (await superDb.storage.from("shipment-documents").list(id)).data;
  expect(await files()).toHaveLength(1);
  expect((await adminApi.delete(`/api/shipments/${id}`)).status()).toBe(204);
  expect(await files()).toEqual([]);
});
