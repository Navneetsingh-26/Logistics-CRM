import { randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, request, test as setup } from "@playwright/test";
import { superDb } from "./support/supabase";
import { AUTH_DIR, storageFile, TEST_ROLES, USERS_FILE, type TestUser } from "./support/users";

setup("create test users and save their logins", async ({ baseURL }) => {
  mkdirSync(AUTH_DIR, { recursive: true });
  const run = randomBytes(4).toString("hex");
  const users: Record<string, TestUser> = {};

  for (const role of TEST_ROLES) {
    const email = `e2e-${role}-${run}@example.com`;
    const password = randomBytes(12).toString("base64url"); // new random password every run
    const { data, error } = await superDb.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name: `E2E ${role}` },
    });
    if (error) throw error;
    users[role] = { id: data.user.id, email, password };
    // Saved after every user, so cleanup still works if a later step fails.
    writeFileSync(USERS_FILE, JSON.stringify(users));
    if (role !== "pending") {
      const { error: roleError } = await superDb.from("profiles").update({ role }).eq("id", data.user.id);
      if (roleError) throw roleError;
    }
    if (role === "driver") {
      // The driver login needs a driver record of its own.
      const { data: driver, error: driverError } = await superDb.from("drivers")
        .insert({ name: `E2E-driver-${run}`, phone: "+919876500001", user_id: data.user.id }).select("id").single();
      if (driverError) throw driverError;
      users.driver.driverId = driver.id;
      writeFileSync(USERS_FILE, JSON.stringify(users));
    }
    const api = await request.newContext({ baseURL });
    const login = await api.post("/api/auth/login", { data: { email, password } });
    expect(login.status(), await login.text()).toBe(200);
    await api.storageState({ path: storageFile(role) });
    await api.dispose();
  }
});
