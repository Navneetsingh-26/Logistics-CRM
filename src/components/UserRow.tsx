"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { callApi } from "@/lib/client";
import { label, ROLES } from "@/lib/constants";
import type { Option } from "@/lib/fields";
import type { Profile } from "@/lib/types";

export function UserRow({ user, isSelf, drivers, driverId }: { user: Profile; isSelf: boolean; drivers: Option[]; driverId: string }) {
  const router = useRouter();
  const [role, setRole] = useState<string>(user.role);
  const [driver, setDriver] = useState(driverId);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const result = await callApi("PATCH", `/api/users/${user.id}`, { role, driver_id: role === "driver" ? driver || null : null });
    setBusy(false);
    setMessage(result.ok ? { ok: true, text: "Saved" } : { ok: false, text: Object.values(result.fields)[0] ?? result.message });
    if (result.ok) router.refresh();
  }

  return (
    <li className="card flex flex-wrap items-end justify-between gap-4 py-4" aria-label={user.email}>
      <div className="min-w-0"><p className="font-medium">{user.full_name || user.email}</p><p className="text-sm break-words text-ink-600">{user.email}</p></div>
      {isSelf ? <p className="text-sm text-ink-600">{label(user.role)} (you cannot change your own role)</p> : (
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium">Role
            <select className="input mt-1" value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select>
          </label>
          {role === "driver" && (
            <label className="text-sm font-medium">Driver record
              <select className="input mt-1" value={driver} onChange={(e) => setDriver(e.target.value)}><option value="">Choose…</option>{drivers.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select>
            </label>
          )}
          <button type="button" className="btn" disabled={busy} onClick={save}>Save</button>
        </div>
      )}
      {message && <p role={message.ok ? "status" : "alert"} className={`w-full text-sm ${message.ok ? "text-emerald-800" : "text-red-700"}`}>{message.text}</p>}
    </li>
  );
}
