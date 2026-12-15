import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayInIndia } from "./format";
import { dbError } from "./http";
import type { Lead } from "./types";

/** Open leads whose follow-up day is today or already passed. */
export async function dueFollowUps(db: SupabaseClient): Promise<Lead[]> {
  const { data, error } = await db.from("leads").select("*")
    .in("stage", ["new_lead", "quote_sent"]).lte("next_follow_up", todayInIndia())
    .order("next_follow_up").limit(100);
  if (error) throw dbError(error);
  return data;
}
