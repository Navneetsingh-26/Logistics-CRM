import { NewPage } from "@/components/EditPages";

export const metadata = { title: "New lead" };

export default function Page() {
  return <NewPage entity="leads" title="New lead" />;
}
