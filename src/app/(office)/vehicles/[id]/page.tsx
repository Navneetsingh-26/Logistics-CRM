import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/DeleteButton";
import { ShipmentTable } from "@/components/ShipmentTable";
import { Badge, Details, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { label } from "@/lib/constants";
import { findRecord, listRecords } from "@/lib/data";
import { formatDate, formatNumber } from "@/lib/format";
import type { Shipment, Vehicle } from "@/lib/types";

export const metadata = { title: "Vehicle" };

export default async function Page({ params }: PageProps<"/vehicles/[id]">) {
  const { id } = await params;
  const { db, isAdmin } = await requireStaff();
  const vehicle = await findRecord<Vehicle>(db, "vehicles", id);
  if (!vehicle) notFound();
  const shipments = await listRecords<Shipment>(db, "shipments", { vehicle_id: id });
  return (
    <>
      <PageHeader title={<span className="code">{vehicle.vehicle_number}</span>} back={{ href: "/vehicles", label: "Vehicles" }}>
        <Link className="btn" href={`/vehicles/${id}/edit`}>Edit</Link>
        {isAdmin && <DeleteButton url={`/api/vehicles/${id}`} name={vehicle.vehicle_number} returnTo="/vehicles" />}
      </PageHeader>
      <section className="card mb-6">
        <Details items={[
          ["Type", label(vehicle.vehicle_type)], ["Availability", <Badge key="a" value={vehicle.availability} />],
          ["Capacity (kg)", vehicle.capacity_kg && formatNumber(vehicle.capacity_kg)], ["Insurance expiry", formatDate(vehicle.insurance_expiry)],
          ["Permit expiry", formatDate(vehicle.permit_expiry)], ["PUC expiry", formatDate(vehicle.puc_expiry)], ["Notes", vehicle.notes],
        ]} />
      </section>
      <h2 className="mb-3">Trips ({shipments.total})</h2>
      <ShipmentTable rows={shipments.data} />
    </>
  );
}
