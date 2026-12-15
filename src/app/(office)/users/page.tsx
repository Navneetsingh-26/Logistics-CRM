import { UserRow } from "@/components/UserRow";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { dbError } from "@/lib/http";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Users" };

export default async function Page() {
  const { db, user } = await requireAdmin();
  const [users, drivers] = await Promise.all([
    db.from("profiles").select("id, email, full_name, role, created_at").order("created_at").returns<Profile[]>(),
    db.from("drivers").select("id, name, user_id").order("name").returns<{ id: string; name: string; user_id: string | null }[]>(),
  ]);
  if (users.error) throw dbError(users.error);
  if (drivers.error) throw dbError(drivers.error);
  return (
    <>
      <PageHeader title="Users" />
      <p className="mb-4 max-w-2xl text-sm text-ink-600">
        Create new logins in your Supabase project under Authentication, Users. They appear here as Pending and can see nothing until you give them a role.
        A driver must also be connected to a driver record.
      </p>
      <ul className="grid gap-3">
        {users.data.map((u) => (
          <UserRow key={`${u.id}-${u.role}`} user={u} isSelf={u.id === user.id} driverId={drivers.data.find((d) => d.user_id === u.id)?.id ?? ""}
            drivers={drivers.data.filter((d) => !d.user_id || d.user_id === u.id).map((d) => ({ value: d.id, label: d.name }))} />
        ))}
      </ul>
    </>
  );
}
