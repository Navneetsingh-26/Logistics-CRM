import { NextResponse } from "next/server";
import { ROLES } from "@/lib/constants";
import { api, ApiError, readJson, validate } from "@/lib/http";
import { newPasswordSchema } from "@/lib/schemas";

const fail = (message: string) => new ApiError(422, "validation_error", "Please fix the fields below", { password: message });

/** Sets a new password for the person who is logged in, also after a reset link. */
export const POST = api([...ROLES], async ({ req, db }) => {
  if (req.headers.has("authorization")) throw new ApiError(400, "use_browser_login", "Change the password with the browser login");
  const { password } = validate(newPasswordSchema, await readJson(req));
  const { error } = await db.auth.updateUser({ password });
  if (error?.code === "same_password") throw fail("Choose a password that you have not used before");
  if (error?.code === "weak_password") throw fail(error.message);
  if (error) {
    console.error("Password change failed:", error.code, error.message);
    throw new ApiError(500, "server_error", "Something went wrong on the server");
  }
  // Log out every other device, in case someone else knew the old password.
  await db.auth.signOut({ scope: "others" });
  return NextResponse.json({ message: "Your password has been changed." });
});
