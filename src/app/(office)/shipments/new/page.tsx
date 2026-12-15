import { NewPage } from "@/components/EditPages";

export const metadata = { title: "New shipment" };

export default function Page() {
  return <NewPage entity="shipments" title="New shipment" />;
}
