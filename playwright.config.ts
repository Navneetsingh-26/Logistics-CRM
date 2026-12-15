import { defineConfig, devices } from "@playwright/test";
import { BROKEN_URL } from "./tests/support/broken-server";
import "./tests/support/env";

const PORT = 3100; // not 3000, so your dev server can keep running
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : 3,
  reporter: isCI ? [["html", { open: "never" }], ["github"], ["list"]] : [["html", { open: "never" }], ["list"]],
  use: {
    baseURL: process.env.BASE_URL ?? `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // Creates the test users first and removes them at the end.
    { name: "setup", testMatch: "global.setup.ts", teardown: "cleanup" },
    { name: "cleanup", testMatch: "global.teardown.ts" },
    { name: "api", testDir: "./tests/api", dependencies: ["setup"] },
    { name: "ui", testDir: "./tests/ui", dependencies: ["setup"], use: { ...devices["Desktop Chrome"] } },
  ],
  // Tests run against the real production build.
  webServer: process.env.BASE_URL ? undefined : [
    {
      command: isCI ? `npm run start -- -p ${PORT}` : `npm run build && npm run start -- -p ${PORT}`,
      url: `http://localhost:${PORT}/login`,
      timeout: 240_000,
    },
    // The same app that cannot reach Supabase, to test what people see then. Starts after the build above.
    {
      command: `npm run start -- -p ${new URL(BROKEN_URL).port}`,
      url: `${BROKEN_URL}/login`,
      env: { SUPABASE_URL: "http://127.0.0.1:9" },
    },
  ],
});
