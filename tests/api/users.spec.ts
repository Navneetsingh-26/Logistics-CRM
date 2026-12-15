import { randomBytes } from "node:crypto";
import { expect, test as base } from "../support/fixtures";
import { superDb } from "../support/supabase";
import { testUsers } from "../support/users";

/** A fresh login without a role, removed after the test. */
const test = base.extend<{ newUser: { id: string } }>({
  newUser: async ({}, use) => {
    const { data, error } = await superDb.auth.admin.createUser({ email: `e2e-new-${randomBytes(4).toString("hex")}@example.com`, password: randomBytes(12).toString("hex"), email_confirm: true });
    if (error) throw error;
    await use({ id: data.user.id });
    await superDb.auth.admin.deleteUser(data.user.id);
  },
});

test("an admin gives a new user a role and connects a driver", async ({ adminApi, newUser, data }) => {
  const change = (body: object) => adminApi.patch(`/api/users/${newUser.id}`, { data: body });
  const find = async () => (await (await adminApi.get("/api/users")).json()).data.find((u: { id: string }) => u.id === newUser.id);
  expect((await find()).role).toBe("pending");
  expect((await change({ role: "staff" })).status()).toBe(200);
  expect((await find()).role).toBe("staff");

  expect((await change({ role: "driver" })).status()).toBe(422); // needs a driver record
  const driver = await data.driver();
  expect((await change({ role: "driver", driver_id: driver.id })).status()).toBe(200);
  expect((await change({ role: "driver", driver_id: testUsers().driver.driverId })).status()).toBe(409); // already taken
  expect((await change({ role: "king" })).status()).toBe(422);
});

test("only an admin manages users, and never their own role", async ({ adminApi, staffApi, driverApi, guestApi }) => {
  expect((await staffApi.get("/api/users")).status()).toBe(403);
  expect((await driverApi.get("/api/users")).status()).toBe(403);
  expect((await guestApi.get("/api/users")).status()).toBe(401);
  expect((await staffApi.patch(`/api/users/${testUsers().staff.id}`, { data: { role: "admin" } })).status()).toBe(403);
  expect((await adminApi.patch(`/api/users/${testUsers().admin.id}`, { data: { role: "staff" } })).status()).toBe(409);
});
