import { NewPage } from "@/components/EditPages";

export const metadata = { title: "New vehicle" };

export default function Page() {
  return <NewPage entity="vehicles" title="New vehicle" />;
}
