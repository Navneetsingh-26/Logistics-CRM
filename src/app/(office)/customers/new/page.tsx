import { NewPage } from "@/components/EditPages";

export const metadata = { title: "New customer" };

export default function Page() {
  return <NewPage entity="customers" title="New customer" />;
}
