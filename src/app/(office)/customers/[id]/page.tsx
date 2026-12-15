import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/DeleteButton";
import { ShipmentTable } from "@/components/ShipmentTable";
import { Details, PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { stateName } from "@/lib/constants";
import { findRecord, listRecords } from "@/lib/data";
import type { Customer, Shipment } from "@/lib/types";

export const metadata = { title: "Customer" };

export default async function Page({ params }: PageProps<"/customers/[id]">) {
  const { id } = await params;
  const { db, isAdmin } = await requireStaff();
  const customer = await findRecord<Customer>(db, "customers", id);
  if (!customer) notFound();
  const shipments = await listRecords<Shipment>(db, "shipments", { customer_id: id });
  return (
    <>
      <PageHeader title={customer.company} back={{ href: "/customers", label: "Customers" }}>
        <Link className="btn" href={`/customers/${id}/edit`}>Edit</Link>
        {isAdmin && <DeleteButton url={`/api/customers/${id}`} name={customer.company} returnTo="/customers" />}
      </PageHeader>
      <section className="card mb-6">
        <Details items={[
          ["Contact person", customer.contact_name], ["Phone", customer.phone], ["Email", customer.email],
          ["Address", customer.address], ["GSTIN", customer.gstin], ["State", stateName(customer.state_code)], ["Notes", customer.notes],
        ]} />
      </section>
      <h2 className="mb-3">Shipments ({shipments.total})</h2>
      <ShipmentTable rows={shipments.data} />
    </>
  );
}
