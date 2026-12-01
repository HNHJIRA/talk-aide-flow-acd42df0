import { createFileRoute } from "@tanstack/react-router";
import { verifyWebhook, createStripeClient } from "@/lib/stripe.server";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: { handlers: { POST: async ({ request }) => {
    const env = new URL(request.url).searchParams.get("env");
    if (env !== "sandbox" && env !== "live") return new Response("Invalid environment", { status: 400 });
    let event;
    try { event = await verifyWebhook(request, env); }
    catch { return new Response("Invalid Stripe signature", { status: 400 }); }
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { processPaymentEvent } = await import("@/lib/payment-events.server");
      const result = await processPaymentEvent(event, env, createStripeClient(env), supabaseAdmin);
      return Response.json({ received: true, result });
    } catch (error) {
      console.error("Payment webhook processing failed", error);
      // Retryable: no receipt is committed unless all effects commit together.
      return new Response("Payment event processing failed", { status: 500 });
    }
  } } },
});
