import { EditPage } from "@/components/EditPages";

export const metadata = { title: "Edit quote" };

export default async function Page({ params }: PageProps<"/quotes/[id]/edit">) {
  return <EditPage entity="quotes" id={(await params).id} title="Edit quote" />;
}
