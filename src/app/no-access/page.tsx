import { redirect } from "next/navigation";
import { ActionButton } from "@/components/ActionButton";
import { getPageUser } from "@/lib/auth";

export default async function NoAccessPage() {
  const { user } = await getPageUser();
  if (!user) redirect("/login");
  if (user.role !== "pending") redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="card max-w-md">
        <h1>Waiting for access</h1>
        <p className="my-3 text-sm text-ink-600">Your login ({user.email}) works, but an admin has not given you a role yet. Ask an admin to do this.</p>
        <ActionButton url="/api/auth/logout" goTo="/login">Log out</ActionButton>
      </div>
    </main>
  );
}
