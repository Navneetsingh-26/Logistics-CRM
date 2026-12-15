"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { callApi } from "@/lib/client";

export function DeleteButton({ url, name, returnTo }: { url: string; name: string; returnTo?: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const result = await callApi("DELETE", url);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    dialog.current?.close();
    if (returnTo) router.push(returnTo);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="btn btn-danger" onClick={() => { setError(""); dialog.current?.showModal(); }}>Delete</button>
      <dialog ref={dialog} aria-label={`Delete ${name}`} className="m-auto w-[min(26rem,90vw)] rounded-lg p-6 backdrop:bg-ink-900/50">
        <h2>Delete {name}?</h2>
        <p className="mt-2 text-sm text-ink-600">This cannot be undone.</p>
        {error && <p role="alert" className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>Keep it</button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>{busy ? "Deleting…" : "Yes, delete"}</button>
        </div>
      </dialog>
    </>
  );
}
