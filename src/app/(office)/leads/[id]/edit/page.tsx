import { EditPage } from "@/components/EditPages";

export const metadata = { title: "Edit lead" };

export default async function Page({ params }: PageProps<"/leads/[id]/edit">) {
  return <EditPage entity="leads" id={(await params).id} title="Edit lead" />;
}
