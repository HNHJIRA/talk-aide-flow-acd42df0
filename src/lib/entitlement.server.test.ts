import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSessionEntitlement } from "./entitlement.server";

describe("server session access", () => {
  it("binds even admin entitlement to the authenticated user and session", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { allowed: true, remainingSeconds: 3500 }, error: null });
    expect(await requireSessionEntitlement({ rpc } as unknown as SupabaseClient<Database>, "admin-user", "own-session")).toBe(3500);
    expect(rpc).toHaveBeenCalledWith("check_session_entitlement", { p_user_id: "admin-user", p_session_id: "own-session" });
  });
  it.each([null, { allowed: false, remainingSeconds: 0 }, { allowed: true, remainingSeconds: 0 }, { allowed: false, remainingSeconds: 3600 }])("rejects missing/exhausted/non-live entitlement %j", async data => {
    const rpc = vi.fn().mockResolvedValue({ data, error: null });
    await expect(requireSessionEntitlement({ rpc } as unknown as SupabaseClient<Database>, "user", "session")).rejects.toThrow("Session access denied");
  });
  it("does not ignore a database denial", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: "Session access denied" } });
    await expect(requireSessionEntitlement({ rpc } as unknown as SupabaseClient<Database>, "user", "foreign-session")).rejects.toThrow("Session access denied");
  });
});
