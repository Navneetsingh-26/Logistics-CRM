import { Nav, type NavItem } from "@/components/Nav";
import { requireStaff } from "@/lib/auth";
import { label } from "@/lib/constants";

export default async function OfficeLayout({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = await requireStaff();
  const items: NavItem[] = [
    { href: "/", label: "Dashboard" },
    { href: "/leads", label: "Leads" },
    { href: "/quotes", label: "Quotes" },
    { href: "/customers", label: "Customers" },
    { href: "/shipments", label: "Shipments" },
    { href: "/invoices", label: "Invoices" },
    { href: "/drivers", label: "Drivers" },
    { href: "/vehicles", label: "Vehicles" },
    ...(isAdmin ? [{ href: "/settings", label: "Settings" }] : []),
  ];
  return (
    <>
      <Nav items={items} userName={user.name} role={label(user.role)} />
      <main className="p-4 sm:p-8 lg:ml-56"><div className="mx-auto max-w-6xl">{children}</div></main>
    </>
  );
}
