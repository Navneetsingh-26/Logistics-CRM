import { NewPage } from "@/components/EditPages";

export const metadata = { title: "New driver" };

export default function Page() {
  return <NewPage entity="drivers" title="New driver" />;
}
