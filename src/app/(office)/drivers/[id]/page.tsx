import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/DeleteButton";
import { ShipmentTable } from "@/components/ShipmentTable";
import { Badge, Details, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { findRecord, listRecords } from "@/lib/data";
import { formatDate } from "@/lib/format";
import type { Driver, Shipment } from "@/lib/types";

export const metadata = { title: "Driver" };

export default async function Page({ params }: PageProps<"/drivers/[id]">) {
  const { id } = await params;
  const { db, isAdmin } = await requireStaff();
  const driver = await findRecord<Driver>(db, "drivers", id);
  if (!driver) notFound();
  const shipments = await listRecords<Shipment>(db, "shipments", { driver_id: id });
  return (
    <>
      <PageHeader title={driver.name} back={{ href: "/drivers", label: "Drivers" }}>
        <Link className="btn" href={`/drivers/${id}/edit`}>Edit</Link>
        {isAdmin && <DeleteButton url={`/api/drivers/${id}`} name={driver.name} returnTo="/drivers" />}
      </PageHeader>
      <section className="card mb-6">
        <Details items={[
          ["Phone", driver.phone], ["Availability", <Badge key="a" value={driver.availability} />],
          ["Licence number", driver.license_number], ["Licence expiry", formatDate(driver.license_expiry)], ["Notes", driver.notes],
        ]} />
      </section>
      <h2 className="mb-3">Trips ({shipments.total})</h2>
      <ShipmentTable rows={shipments.data} />
    </>
  );
}
