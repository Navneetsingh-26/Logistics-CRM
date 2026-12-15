import { EditPage } from "@/components/EditPages";

export const metadata = { title: "Edit invoice" };

export default async function Page({ params }: PageProps<"/invoices/[id]/edit">) {
  return <EditPage entity="invoices" id={(await params).id} title="Edit invoice" />;
}
