import "server-only";
import { dbError } from "./http";
import { supabaseAnonymous } from "./supabase";
import type { PublicTracking } from "./types";

/** Uses a client with no login, so it can only ever see what a stranger may see. */
export async function trackShipment(input: string): Promise<PublicTracking | null> {
  const number = input.trim().toUpperCase();
  if (!/^TRK-[2-9A-HJ-NP-Z]{12}$/.test(number)) return null;
  const { data, error } = await supabaseAnonymous().rpc("track_shipment", { p_tracking_number: number });
  if (error) throw dbError(error);
  return data as PublicTracking | null;
}
