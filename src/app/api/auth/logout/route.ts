import { checkOrigin, publicApi } from "@/lib/http";
import { supabaseFromCookies } from "@/lib/supabase";

export const POST = publicApi(async ({ req }) => {
  checkOrigin(req);
  const db = await supabaseFromCookies();
  await db.auth.signOut({ scope: "local" });
  return new Response(null, { status: 204 });
});
