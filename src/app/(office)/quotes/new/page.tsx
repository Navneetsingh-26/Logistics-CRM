import { NewPage } from "@/components/EditPages";
import { addDays, todayInIndia } from "@/lib/format";

export const metadata = { title: "New quote" };

export default async function Page({ searchParams }: PageProps<"/quotes/new">) {
  const query = await searchParams;
  const today = todayInIndia();
  // The rate calculator links here with its numbers, e.g. ?price=12000&vehicle_type=lcv
  const prefill = Object.fromEntries(["vehicle_type", "distance_km", "weight_kg", "price"].map((key) => [key, query[key]]));
  return (
    <NewPage entity="quotes" title="New quote" values={{
      lead_id: query.lead, customer_id: query.customer, valid_until: addDays(today, 7), ...prefill,
    }} />
  );
}
