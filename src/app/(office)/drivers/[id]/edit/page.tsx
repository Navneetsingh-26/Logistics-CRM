import { EditPage } from "@/components/EditPages";

export const metadata = { title: "Edit driver" };

export default async function Page({ params }: PageProps<"/drivers/[id]/edit">) {
  return <EditPage entity="drivers" id={(await params).id} title="Edit driver" />;
}
