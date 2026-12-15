import Link from "next/link";
import { ListPage } from "@/components/ListPage";
import { Badge } from "@/components/ui";
import { AVAILABILITY, label, VEHICLE_TYPES } from "@/lib/constants";
import { toOptions } from "@/lib/fields";
import { formatNumber } from "@/lib/format";
import type { Vehicle } from "@/lib/types";

export const metadata = { title: "Vehicles" };

export default async function Page({ searchParams }: PageProps<"/vehicles">) {
  return (
    <ListPage<Vehicle> entity="vehicles" title="Vehicles" newLabel="New vehicle" query={await searchParams}
      filters={[
        { name: "vehicle_type", label: "Type", options: toOptions(VEHICLE_TYPES) },
        { name: "availability", label: "Availability", options: toOptions(AVAILABILITY) },
      ]}
      columns={[
        { header: "Vehicle number", cell: (v) => <Link className="link code" href={`/vehicles/${v.id}`}>{v.vehicle_number}</Link> },
        { header: "Type", cell: (v) => label(v.vehicle_type) },
        { header: "Capacity (kg)", cell: (v) => (v.capacity_kg ? formatNumber(v.capacity_kg) : "—"), numeric: true, wideOnly: true },
        { header: "Availability", cell: (v) => <Badge value={v.availability} /> },
      ]} />
  );
}
