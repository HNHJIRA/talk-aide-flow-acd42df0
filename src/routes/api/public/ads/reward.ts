import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const RewardSchema = z.object({
  userId: z.string().uuid(),
  sessionId: z.string().uuid().nullable().optional(),
  provider: z.string().min(1).max(60),
  eventId: z.string().min(8).max(200),
});

async function validSignature(request: Request, body: string): Promise<boolean> {
  const secret = process.env["AD_REWARD_WEBHOOK_SECRET"];
  const signature = request.headers.get("x-ad-signature");
  const timestamp = request.headers.get("x-ad-timestamp");
  if (!secret || !signature || !timestamp) return false;
  if (!Number.isFinite(Number(timestamp)) || Math.abs(Date.now() - Number(timestamp)) > 300_000) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${body}`));
  const expected = Buffer.from(new Uint8Array(signed)).toString("hex");
  return signature === expected;
}

export const Route = createFileRoute("/api/public/ads/reward")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = await request.text();
        if (!process.env["AD_REWARD_WEBHOOK_SECRET"]) {
          return Response.json({ error: "Rewarded ads are not configured" }, { status: 503 });
        }
        if (!(await validSignature(request, body))) {
          return Response.json({ error: "Invalid reward signature" }, { status: 401 });
        }
        try {
          const data = RewardSchema.parse(JSON.parse(body));
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: settings } = await supabaseAdmin
            .from("business_settings")
            .select("value")
            .eq("key", "rewarded_ads")
            .maybeSingle();
          const config = settings?.value as { enabled?: boolean; provider?: string; extension_seconds?: number } | undefined;
          if (!config?.enabled || !config.provider || config.provider === "not_configured" || data.provider !== config.provider) return Response.json({ error: "Verified provider is not enabled" }, { status: 403 });
          const { data: reward, error } = await supabaseAdmin.rpc("grant_verified_ad_reward", {
            p_user_id: data.userId,
            p_session_id: (data.sessionId ?? null) as string,
            p_provider: data.provider,
            p_provider_event_id: data.eventId,
            p_extension_seconds: Number(config.extension_seconds ?? 900),
          });
          if (error) throw error;
          return Response.json({ received: true, reward });
        } catch (error) {
          console.error("Ad reward webhook error", error);
          return Response.json({ error: "Reward could not be verified" }, { status: 400 });
        }
      },
    },
  },
});
