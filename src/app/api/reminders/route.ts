import { NextResponse } from "next/server";
import { api, STAFF } from "@/lib/http";
import { dueFollowUps, expiringPapers } from "@/lib/reminders";

export const GET = api(STAFF, async ({ db }) => {
  const [follow_ups, expiring_papers] = await Promise.all([dueFollowUps(db), expiringPapers(db)]);
  return NextResponse.json({ follow_ups, expiring_papers });
});
