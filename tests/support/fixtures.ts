import { test as base, type APIRequestContext, type PlaywrightWorkerArgs } from "@playwright/test";
import { createLogin, removeLogin, type FreshLogin } from "./accounts";
import { TestData } from "./data";
import { storageFile, type TestRole } from "./users";

type Fixtures = {
  /** API clients logged in as each role, and one with no login. */
  adminApi: APIRequestContext;
  staffApi: APIRequestContext;
  driverApi: APIRequestContext;
  pendingApi: APIRequestContext;
  guestApi: APIRequestContext;
  /** Creates records and deletes them after the test. */
  data: TestData;
  /** A new staff login of its own, for tests that change the password. Removed after the test. */
  freshLogin: FreshLogin;
};

const apiAs = (role?: TestRole) =>
  async ({ playwright, baseURL }: { playwright: PlaywrightWorkerArgs["playwright"]; baseURL?: string }, use: (api: APIRequestContext) => Promise<void>) => {
    const api = await playwright.request.newContext({
      baseURL, storageState: role ? storageFile(role) : { cookies: [], origins: [] },
    });
    await use(api);
    await api.dispose();
  };

export const test = base.extend<Fixtures>({
  adminApi: apiAs("admin"),
  staffApi: apiAs("staff"),
  driverApi: apiAs("driver"),
  pendingApi: apiAs("pending"),
  guestApi: apiAs(),
  data: async ({ adminApi }, use) => {
    const data = new TestData(adminApi);
    await use(data);
    await data.cleanup();
  },
  freshLogin: async ({}, use) => {
    const login = await createLogin("staff");
    await use(login);
    await removeLogin(login);
  },
});

export { expect } from "@playwright/test";
