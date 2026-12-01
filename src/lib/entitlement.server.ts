import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export async function requireSessionEntitlement(db: SupabaseClient<Database>, userId: string, sessionId: string): Promise<number> {
  const { data, error } = await db.rpc("check_session_entitlement", { p_session_id: sessionId, p_user_id: userId });
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object" || Array.isArray(data) || data["allowed"] !== true || !Number.isFinite(Number(data["remainingSeconds"])) || Number(data["remainingSeconds"]) <= 0) {
    throw new Error("Session access denied. Your available time has ended or this session is not live.");
  }
  return Number(data["remainingSeconds"]);
}