import Link from "next/link";
import { ListPage } from "@/components/ListPage";
import type { Customer } from "@/lib/types";

export const metadata = { title: "Customers" };

export default async function Page({ searchParams }: PageProps<"/customers">) {
  return (
    <ListPage<Customer> entity="customers" title="Customers" newLabel="New customer" query={await searchParams} columns={[
      { header: "Company", cell: (c) => <Link className="link" href={`/customers/${c.id}`}>{c.company}</Link> },
      { header: "Contact person", cell: (c) => c.contact_name },
      { header: "Phone", cell: (c) => c.phone },
      { header: "Email", cell: (c) => c.email ?? "—", wideOnly: true },
    ]} />
  );
}
