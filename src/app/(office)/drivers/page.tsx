import Link from "next/link";
import { ListPage } from "@/components/ListPage";
import { Badge } from "@/components/ui";
import { AVAILABILITY } from "@/lib/constants";
import { toOptions } from "@/lib/fields";
import type { Driver } from "@/lib/types";

export const metadata = { title: "Drivers" };

export default async function Page({ searchParams }: PageProps<"/drivers">) {
  return (
    <ListPage<Driver> entity="drivers" title="Drivers" newLabel="New driver" query={await searchParams}
      filters={[{ name: "availability", label: "Availability", options: toOptions(AVAILABILITY) }]}
      columns={[
        { header: "Name", cell: (d) => <Link className="link" href={`/drivers/${d.id}`}>{d.name}</Link> },
        { header: "Phone", cell: (d) => d.phone },
        { header: "Licence number", cell: (d) => d.license_number ?? "—", wideOnly: true },
        { header: "Availability", cell: (d) => <Badge value={d.availability} /> },
      ]} />
  );
}
