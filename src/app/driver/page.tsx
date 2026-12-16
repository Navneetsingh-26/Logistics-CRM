import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { DOCUMENT_TYPES } from "@/components/Documents";
import { StatusForm } from "@/components/StatusForm";
import { UploadForm } from "@/components/UploadForm";
import { Badge, Empty } from "@/components/ui";
import { getPageUser } from "@/lib/auth";
import { formatDate, formatNumber } from "@/lib/format";
import { dbError } from "@/lib/http";
import type { Trip } from "@/lib/types";

export const metadata: Metadata = { title: "My trips" };

function TripCard({ trip }: { trip: Trip }) {
  const isDone = trip.status === "delivered";
  return (
    <li className="card" aria-label={trip.tracking_number}>
      <div className="flex items-center justify-between gap-3"><span className="code text-sm">{trip.tracking_number}</span><Badge value={trip.status} /></div>
      <p className="mt-3 text-xl font-semibold">{trip.origin} → {trip.destination}</p>
      <dl className="mt-3 grid gap-1 text-sm">
        <div><dt className="inline text-ink-600">Pickup: </dt><dd className="inline">{formatDate(trip.pickup_date)}</dd></div>
        <div><dt className="inline text-ink-600">Deliver by: </dt><dd className="inline">{formatDate(trip.delivery_date)}</dd></div>
        <div><dt className="inline text-ink-600">Load: </dt><dd className="inline">{formatNumber(trip.weight_kg)} kg{trip.vehicle_number && `, vehicle ${trip.vehicle_number}`}</dd></div>
        <div><dt className="inline text-ink-600">Customer: </dt><dd className="inline">{trip.company}, {trip.contact_name}</dd></div>
        {trip.address && <div><dt className="inline text-ink-600">Address: </dt><dd className="inline">{trip.address}</dd></div>}
      </dl>
      <a href={`tel:${trip.phone}`} className="btn mt-4 w-full">Call {trip.phone}</a>
      {!isDone && <div className="mt-5 border-t border-ink-100 pt-5"><StatusForm url={`/api/driver/trips/${trip.id}/status`} status={trip.status} pickupDate={trip.pickup_date} allowCancel={false} /></div>}
      {trip.status !== "booked" && (
        <div className="mt-5 border-t border-ink-100 pt-5">
          <p className="mb-3 text-sm">{trip.proof_count > 0 ? `Proof of delivery saved (${trip.proof_count})` : "No proof of delivery yet"}</p>
          <UploadForm url={`/api/driver/trips/${trip.id}/proof`} label="Proof of delivery (photo or PDF)" accept={DOCUMENT_TYPES} doneMessage="Proof of delivery saved" />
        </div>
      )}
    </li>
  );
}

export default async function DriverPage() {
  const { db, user } = await getPageUser();
  if (!user) redirect("/login");
  if (user.role !== "driver") redirect("/");
  const { data, error } = await db.rpc("driver_trips");
  if (error) throw dbError(error);
  const trips = data as Trip[];
  const open = trips.filter((t) => t.status !== "delivered");
  const done = trips.filter((t) => t.status === "delivered");
  return (
    <>
      <header className="flex items-center justify-between gap-3 bg-ink-900 px-4 py-3 text-white">
        <div><p className="font-semibold">My trips</p><p className="text-sm text-ink-200">{user.name}</p></div>
        <ActionButton url="/api/auth/logout" goTo="/login">Log out</ActionButton>
      </header>
      <main className="mx-auto max-w-lg p-4">
        {open.length === 0 ? <Empty>You have no open trips.</Empty> : <ul className="grid gap-4">{open.map((t) => <TripCard key={t.id} trip={t} />)}</ul>}
        {done.length > 0 && <><h2 className="mt-8 mb-3">Delivered in the last 30 days</h2><ul className="grid gap-4">{done.map((t) => <TripCard key={t.id} trip={t} />)}</ul></>}
      </main>
    </>
  );
}
