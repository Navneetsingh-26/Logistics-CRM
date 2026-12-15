import { readFileSync } from "node:fs";

export const AUTH_DIR = "tests/.auth";
export const TEST_ROLES = ["admin", "staff", "driver", "pending"] as const;
export type TestRole = (typeof TEST_ROLES)[number];
export type TestUser = { id: string; email: string; password: string; driverId?: string };

/** Saved login cookies, so most tests can skip the login page. */
export const storageFile = (role: TestRole) => `${AUTH_DIR}/${role}.json`;
export const USERS_FILE = `${AUTH_DIR}/users.json`;

export const testUsers = (): Record<TestRole, TestUser> => JSON.parse(readFileSync(USERS_FILE, "utf8"));
