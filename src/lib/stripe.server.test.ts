import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyWebhook } from "./stripe.server";
const secret = "whsec_unit_test_fixture_not_a_real_secret";
async function request(timestamp: string, body = '{"id":"evt_fixture","type":"invoice.paid","livemode":false,"data":{"object":{}}}') {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = Buffer.from(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${body}`))).toString("hex");
  return new Request("https://example.test/api/public/payments/webhook?env=sandbox", { method: "POST", body, headers: { "stripe-signature": `t=${timestamp},v1=${signature}` } });
}
afterEach(() => vi.unstubAllEnvs());
describe("Stripe webhook signature", () => {
  it("accepts a current correctly signed fixture", async () => {
    vi.stubEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET", secret);
    expect((await verifyWebhook(await request(String(Math.floor(Date.now() / 1000))), "sandbox")).id).toBe("evt_fixture");
  });
  it("rejects replay outside five minutes", async () => {
    vi.stubEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET", secret);
    await expect(verifyWebhook(await request(String(Math.floor(Date.now() / 1000) - 301)), "sandbox")).rejects.toThrow("timestamp too old");
  });
  it("rejects nonnumeric timestamps even with a matching HMAC", async () => {
    vi.stubEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET", secret);
    await expect(verifyWebhook(await request("not-a-time"), "sandbox")).rejects.toThrow("timestamp too old");
  });
  it("rejects a signature from the other environment", async () => {
    vi.stubEnv("PAYMENTS_SANDBOX_WEBHOOK_SECRET", secret); vi.stubEnv("PAYMENTS_LIVE_WEBHOOK_SECRET", "different_fixture_secret");
    await expect(verifyWebhook(await request(String(Math.floor(Date.now() / 1000))), "live")).rejects.toThrow("Invalid webhook signature");
  });
});
