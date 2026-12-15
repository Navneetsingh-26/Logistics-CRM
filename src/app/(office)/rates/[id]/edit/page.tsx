import { notFound } from "next/navigation";
import { RecordForm } from "@/components/RecordForm";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { label } from "@/lib/constants";
import { formFields } from "@/lib/fields";

export const metadata = { title: "Edit rate" };

export default async function Page({ params }: PageProps<"/rates/[id]/edit">) {
  const { id } = await params;
  const { db } = await requireAdmin();
  const { data } = await db.from("rate_cards").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  return (
    <>
      <PageHeader title={`${label(id)} rate`} back={{ href: "/rates", label: "Rates" }} />
      <RecordForm entity="rates" id={id} values={data} fields={formFields.rates()} returnTo="/rates" />
    </>
  );
}
