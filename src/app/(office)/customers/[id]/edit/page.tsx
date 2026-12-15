import { EditPage } from "@/components/EditPages";

export const metadata = { title: "Edit customer" };

export default async function Page({ params }: PageProps<"/customers/[id]/edit">) {
  return <EditPage entity="customers" id={(await params).id} title="Edit customer" />;
}
