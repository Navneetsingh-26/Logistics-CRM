"use client";

import { useState } from "react";
import { callApi } from "@/lib/client";

export function ForgotForm() {
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    setBusy(true);
    setError("");
    setSent("");
    const result = await callApi<{ message: string }>("POST", "/api/auth/forgot-password", { email });
    setBusy(false);
    if (!result.ok) return setError(Object.values(result.fields)[0] ?? result.message);
    setSent(`${result.data.message} Check your inbox and spam folder. The link works once and expires after 1 hour.`);
  }

  return (
    <form onSubmit={submit} method="post" noValidate className="grid gap-4">
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      {sent && <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">{sent}</p>}
      <label className="text-sm font-medium">Email<input name="email" type="email" autoComplete="username" className="input mt-1" /></label>
      <button className="btn btn-primary" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
    </form>
  );
}
