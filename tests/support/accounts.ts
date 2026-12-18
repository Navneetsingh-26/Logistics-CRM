import { randomBytes } from "node:crypto";
import { deleteEmails } from "./mail";
import { superDb } from "./supabase";

export type FreshLogin = { id: string; email: string; password: string };

/** A login that only one test uses, so changing its password cannot break other tests. */
export async function createLogin(role: "staff" | "admin" | "pending"): Promise<FreshLogin> {
  const email = `e2e-reset-${randomBytes(4).toString("hex")}@example.com`;
  const password = randomBytes(12).toString("base64url");
  const { data, error } = await superDb.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  if (role !== "pending") {
    const { error: roleError } = await superDb.from("profiles").update({ role }).eq("id", data.user.id);
    if (roleError) throw roleError;
  }
  return { id: data.user.id, email, password };
}

export async function removeLogin(login: FreshLogin) {
  await superDb.auth.admin.deleteUser(login.id);
  await deleteEmails(login.email);
}
