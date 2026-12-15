import { notFound } from "next/navigation";
import { RecordForm } from "@/components/RecordForm";
import { PageHeader } from "@/components/ui";
import { requireStaff } from "@/lib/auth";
import { findRecord } from "@/lib/data";
import { formFields } from "@/lib/fields";
import type { Expense } from "@/lib/types";

export const metadata = { title: "Edit expense" };

export default async function Page({ params }: PageProps<"/expenses/[id]/edit">) {
  const { db } = await requireStaff();
  const expense = await findRecord<Expense>(db, "expenses", (await params).id);
  if (!expense) notFound();
  const shipment = `/shipments/${expense.shipment_id}`;
  return (
    <>
      <PageHeader title="Edit expense" back={{ href: shipment, label: "Shipment" }} />
      <RecordForm entity="expenses" id={expense.id} values={expense} fields={formFields.expenses()} returnTo={shipment} />
    </>
  );
}
