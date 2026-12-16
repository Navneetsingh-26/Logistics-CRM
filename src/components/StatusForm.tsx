"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { callApi } from "@/lib/client";
import { label, NEXT_STATUSES, type ShipmentStatus } from "@/lib/constants";
import { formatDate, todayInIndia } from "@/lib/format";

/** Shows only the status changes that are allowed now. */
export function StatusForm({ url, status, pickupDate, allowCancel = true }: { url: string; status: ShipmentStatus; pickupDate: string; allowCancel?: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [askEarly, setAskEarly] = useState(false);
  const next = NEXT_STATUSES[status].filter((s) => allowCancel || s !== "cancelled");

  if (next.length === 0) return <p className="text-sm text-ink-600">This shipment is closed. Its status cannot change any more.</p>;

  async function change(to: ShipmentStatus, confirmed = false) {
    // A truck may leave early, so this is a question and not a rule.
    if (to === "picked_up" && !confirmed && todayInIndia() < pickupDate) return setAskEarly(true);
    setAskEarly(false);
    setBusy(true);
    setError("");
    const result = await callApi("POST", url, { status: to, note });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setNote("");
    router.refresh();
  }

  return (
    <div className="grid gap-3">
      <label className="text-sm font-medium">
        Note for the history <span className="font-normal text-ink-600">(optional)</span>
        <input className="input mt-1" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      </label>
      {askEarly ? (
        <div role="alert" className="rounded-md bg-amber-50 px-3 py-3 text-sm text-amber-900">
          <p>Pickup is planned for {formatDate(pickupDate)}. Was it really picked up today?</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" onClick={() => change("picked_up", true)}>Yes, picked up early</button>
            <button type="button" className="btn" onClick={() => setAskEarly(false)}>Go back</button>
          </div>
        </div>
      ) : <div className="flex flex-wrap gap-3">
        {next.map((to) => (
          <button key={to} type="button" disabled={busy} onClick={() => change(to)} className={`btn ${to === "cancelled" ? "btn-danger" : "btn-primary"}`}>
            {to === "cancelled" ? "Cancel shipment" : `Mark as ${label(to).toLowerCase()}`}
          </button>
        ))}
      </div>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
