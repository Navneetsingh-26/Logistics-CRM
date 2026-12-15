import { EditPage } from "@/components/EditPages";

export const metadata = { title: "Edit shipment" };

export default async function Page({ params }: PageProps<"/shipments/[id]/edit">) {
  return <EditPage entity="shipments" id={(await params).id} title="Edit shipment" />;
}
