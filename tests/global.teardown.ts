import { existsSync, rmSync } from "node:fs";
import { test as teardown } from "@playwright/test";
import { superDb } from "./support/supabase";
import { AUTH_DIR, testUsers, USERS_FILE } from "./support/users";

teardown("remove test users", async () => {
  if (!existsSync(USERS_FILE)) return;
  for (const user of Object.values(testUsers())) {
    if (user.driverId) await superDb.from("drivers").delete().eq("id", user.driverId);
    const { error } = await superDb.auth.admin.deleteUser(user.id);
    if (error) throw error;
  }
  rmSync(AUTH_DIR, { recursive: true, force: true });
});
