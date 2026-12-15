"use client";

import { useState } from "react";
import { callApi } from "@/lib/client";

export function LoginForm({ next }: { next: string }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    const result = await callApi("POST", "/api/auth/login", { email: data.get("email"), password: data.get("password") });
    if (!result.ok) {
      setBusy(false);
      return setError(Object.values(result.fields)[0] ?? result.message);
    }
    window.location.assign(next);
  }

  // method="post" so a click before the JavaScript has loaded can never put the password in the URL.
  return (
    <form onSubmit={submit} method="post" noValidate className="grid gap-4">
      {error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <label className="text-sm font-medium">Email<input name="email" type="email" autoComplete="username" className="input mt-1" /></label>
      <label className="text-sm font-medium">Password<input name="password" type="password" autoComplete="current-password" className="input mt-1" /></label>
      <button className="btn btn-primary" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
    </form>
  );
}
