import { redirect } from "next/navigation";

async function openTracking(form: FormData) {
  "use server";
  const number = String(form.get("number") ?? "").trim().toUpperCase().slice(0, 40);
  redirect(number ? `/track/${encodeURIComponent(number)}` : "/track");
}

export function TrackForm() {
  return (
    <form action={openTracking} className="card flex flex-wrap items-end gap-3">
      <label className="min-w-56 flex-1 text-sm font-medium">Tracking number
        <input name="number" required placeholder="TRK-" autoComplete="off" className="input code mt-1 uppercase" />
      </label>
      <button className="btn btn-primary">Track</button>
    </form>
  );
}
