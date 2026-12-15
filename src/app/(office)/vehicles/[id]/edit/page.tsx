import { EditPage } from "@/components/EditPages";

export const metadata = { title: "Edit vehicle" };

export default async function Page({ params }: PageProps<"/vehicles/[id]/edit">) {
  return <EditPage entity="vehicles" id={(await params).id} title="Edit vehicle" />;
}
