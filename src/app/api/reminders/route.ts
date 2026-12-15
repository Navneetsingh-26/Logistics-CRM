import { NextResponse } from "next/server";
import { api, STAFF } from "@/lib/http";
import { dueFollowUps } from "@/lib/reminders";

export const GET = api(STAFF, async ({ db }) => NextResponse.json({ follow_ups: await dueFollowUps(db) }));
