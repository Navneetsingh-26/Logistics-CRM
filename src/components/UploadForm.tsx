"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { callApi } from "@/lib/client";
import type { Option } from "@/lib/fields";

/** Phone photos are often bigger than the upload limit, so make them smaller first. */
async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 1_500_000) return file;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file; // the server checks the size and type anyway
  }
}

export function UploadForm({ url, label, accept, kinds, button = "Upload", doneMessage }: {
  url: string; label: string; accept: string; kinds?: Option[]; button?: string;
  /** Text shown after success. "{n}" becomes the number of imported rows. */
  doneMessage: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [details, setDetails] = useState<string[]>([]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file") as File;
    setDone("");
    setDetails([]);
    if (!file?.size) return setError("Choose a file");
    setBusy(true);
    setError("");
    data.set("file", await shrinkPhoto(file));
    const result = await callApi<{ imported?: number }>("POST", url, data);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      setDetails(Object.entries(result.fields).map(([field, message]) => `${field}: ${message}`));
      return;
    }
    form.reset();
    setDone(doneMessage.replace("{n}", String(result.data.imported ?? 1)));
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        {kinds && (
          <label className="text-sm font-medium">Document type
            <select name="kind" className="input mt-1">{kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select>
          </label>
        )}
        <label className="min-w-48 flex-1 text-sm font-medium">{label}
          <input type="file" name="file" accept={accept} className="input mt-1" />
        </label>
        <button className="btn" disabled={busy}>{busy ? "Uploading…" : button}</button>
      </div>
      {error && (
        <div role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          <p>{error}</p>
          {details.length > 0 && <ul className="mt-2 list-disc pl-5">{details.map((d) => <li key={d}>{d}</li>)}</ul>}
        </div>
      )}
      {done && <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{done}</p>}
    </form>
  );
}
