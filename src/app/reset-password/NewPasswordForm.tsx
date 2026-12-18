"use client";

import { useState } from "react";
import { callApi } from "@/lib/client";
import { fieldErrors, newPasswordSchema } from "@/lib/schemas";

export function NewPasswordForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = { password: String(data.get("password") ?? ""), confirm: String(data.get("confirm") ?? "") };
    setMessage("");
    const checked = newPasswordSchema.safeParse(input);
    if (!checked.success) return setErrors(fieldErrors(checked.error));
    setErrors({});
    setBusy(true);
    const result = await callApi("POST", "/api/auth/password", input);
    setBusy(false);
    if (!result.ok) {
      setErrors(result.fields);
      return setMessage(Object.keys(result.fields).length ? "" : result.message);
    }
    setDone(true);
  }

  if (done) {
    return (
      <div className="grid gap-4">
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">Your password has been changed. Other devices have been logged out.</p>
        {/* A full page load, so every page shows the new login. */}
        {/* eslint-disable-next-line @next/next/no-location-assign-relative-destination */}
        <button type="button" className="btn btn-primary" onClick={() => window.location.assign("/")}>Continue</button>
      </div>
    );
  }

  const box = (name: string, label: string) => (
    <label className="text-sm font-medium">{label}
      <input name={name} type="password" autoComplete="new-password" className="input mt-1" aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined} />
      {errors[name] && <span id={`${name}-error`} className="mt-1 block font-normal text-red-700">{errors[name]}</span>}
    </label>
  );

  return (
    <form onSubmit={submit} method="post" noValidate className="grid gap-4">
      {message && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{message}</p>}
      {box("password", "New password")}
      {box("confirm", "New password again")}
      <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save new password"}</button>
    </form>
  );
}
