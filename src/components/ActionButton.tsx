"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { callApi } from "@/lib/client";

/** A button that calls the API once, then opens a page or refreshes this one. */
export function ActionButton({ url, method = "POST", body, children, primary, goTo }: {
  url: string; method?: string; body?: unknown; children: React.ReactNode; primary?: boolean;
  /** Page to open afterwards. ":id" is replaced by the id the API returned. */
  goTo?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    const result = await callApi<{ id?: string } | null>(method, url, body);
    setBusy(false);
    if (!result.ok) return setError(Object.values(result.fields)[0] ?? result.message);
    if (goTo) router.push(goTo.replace(":id", result.data?.id ?? ""));
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" className={`btn ${primary ? "btn-primary" : ""}`} disabled={busy} onClick={run}>{busy ? "Please wait…" : children}</button>
      {error && <span role="alert" className="max-w-xs text-sm text-red-700">{error}</span>}
    </span>
  );
}
