import { RecordForm } from "@/components/RecordForm";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formFields } from "@/lib/fields";
import { dbError } from "@/lib/http";

export const metadata = { title: "Settings" };

export default async function Page() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("company_settings").select("*").single();
  if (error) throw dbError(error);
  return (
    <>
      <PageHeader title="Company settings" />
      <p className="mb-4 max-w-2xl text-sm text-ink-600">These details are printed on new invoices. Invoices you already issued keep the old details.</p>
      <RecordForm key={data.updated_at} entity="settings" id="company" values={data} fields={formFields.settings()} returnTo="/settings" submitLabel="Save settings" noCancel />
    </>
  );
}
