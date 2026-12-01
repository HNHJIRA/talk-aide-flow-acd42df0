import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowUpRight, CheckCircle2, Clock3, CreditCard, ReceiptText, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { PaymentTestModeBanner } from "@/components/billing/PaymentTestModeBanner";
import { RewardedAdCard } from "@/components/billing/RewardedAdCard";
import { getBusinessSnapshot } from "@/lib/billing.functions";
import { createPortalSession } from "@/lib/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { useAuth } from "@/hooks/useAuth";
import { formatDuration } from "@/lib/format";
import { formatInterval, formatMoney } from "@/lib/billing.types";
import { hasSubscriptionAccess } from "@/lib/billing.rules";

export const Route = createFileRoute("/_authenticated/billing")({
  validateSearch: z.object({ checkout: z.string().optional(), session_id: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Billing & usage — InterviewCopilot" },
      { name: "description", content: "Review your plan, free time, renewal, payments and subscription management." },
      { property: "og:title", content: "Billing & usage — InterviewCopilot" },
      { property: "og:description", content: "Manage your InterviewCopilot plan and understand your remaining usage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: BillingPage,
});

function BillingPage() {
  const { user } = useAuth();
  const { checkout } = Route.useSearch();
  const [portalBusy, setPortalBusy] = useState(false);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["business-snapshot"],
    queryFn: () => getBusinessSnapshot({ data: { environment: getStripeEnvironment() } }),
  });

  const openPortal = async () => {
    setPortalBusy(true);
    const result = await createPortalSession({
      data: { environment: getStripeEnvironment(), returnUrl: `${window.location.origin}/billing` },
    });
    setPortalBusy(false);
    if ("error" in result) toast.error(result.error);
    else window.open(result.url, "_blank", "noopener,noreferrer");
  };

  if (isLoading) return <AppShell title="Billing">Loading your plan and usage…</AppShell>;
  if (error || !data) {
    return <AppShell title="Billing"><Button onClick={() => void refetch()}>Try again</Button></AppShell>;
  }
  const subscription = data.plan;
  const paid = subscription ? hasSubscriptionAccess(subscription.status, subscription.current_period_end) : false;
  const lastPayment = data.billingEvents.find((event) => event.status === "paid");
  const usageLimit = subscription?.plan?.usage_limit_seconds ?? null;
  const paidRemaining = usageLimit == null ? null : Math.max(0, usageLimit - data.currentPeriodSeconds);

  return (
    <>
      <PaymentTestModeBanner />
      <AppShell title="Billing & usage">
        <div className="mx-auto grid max-w-6xl gap-6">
          {checkout === "complete" ? (
            <div className="panel flex items-center gap-3 border-success/40 bg-success/10 p-4 text-sm text-success">
              <CheckCircle2 className="size-5" /> Checkout completed. Your plan will update after the payment is verified.
              <Button size="sm" variant="ghost" onClick={() => void refetch()}>Refresh status</Button>
            </div>
          ) : null}
          {subscription?.status === "past_due" ? (
            <div className="panel border-warning/40 bg-warning/10 p-4 text-sm text-warning">
              Your last payment failed. Update your payment method to keep your subscription active.
            </div>
          ) : null}
          {data.accountStatus === "suspended" ? (
            <div className="panel border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              Your account is suspended. Billing remains visible, but new meeting usage is paused.
            </div>
          ) : null}

          <section className="panel overflow-hidden">
            <div className="border-b border-border p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-6">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">Current plan</p>
                  <h2 className="text-3xl font-semibold">{paid ? subscription?.plan?.name : "Free Plan"}</h2>
                  <p className="mt-2 text-sm capitalize text-muted-foreground">
                    {paid ? subscription?.status.replaceAll("_", " ") : `${formatDuration(data.demo.remainingSeconds)} of free demo time remaining`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-semibold">
                    {paid && subscription ? formatMoney(subscription.price_cents, subscription.currency) : "$0"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {paid && subscription ? `per ${formatInterval(subscription.interval_unit, subscription.interval_count)}` : "No payment details required"}
                  </p>
                </div>
              </div>
            </div>
            <div className="grid gap-4 p-6 sm:grid-cols-3">
              <Detail label="Renewal" value={subscription?.current_period_end ? new Date(subscription.current_period_end).toLocaleDateString() : "No renewal"} />
              <Detail label="Renewal status" value={subscription?.cancel_at_period_end ? "Cancels at period end" : paid ? "Renews automatically" : "Not subscribed"} />
              <Detail label="Billing status" value={subscription?.status ?? "Free"} />
            </div>
            <div className="flex flex-wrap gap-3 border-t border-border p-6">
              <Button asChild>
                <Link to="/pricing">{paid ? "Change plan" : "Upgrade"} <ArrowUpRight className="size-4" /></Link>
              </Button>
              <Button variant="outline" disabled={portalBusy || !subscription} onClick={() => void openPortal()}>
                <CreditCard className="size-4" /> {portalBusy ? "Opening…" : "Manage billing"}
              </Button>
              {subscription && !subscription.cancel_at_period_end ? (
                <Button variant="ghost" disabled={portalBusy} onClick={() => void openPortal()}>Cancel subscription</Button>
              ) : null}
              {subscription?.cancel_at_period_end ? (
                <Button variant="outline" disabled={portalBusy} onClick={() => void openPortal()}>
                  <RefreshCw className="size-4" /> Resume subscription
                </Button>
              ) : null}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="panel p-6">
              <div className="mb-5 flex items-center gap-2">
                <Clock3 className="size-5 text-primary" />
                <h2 className="font-semibold">Usage</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Detail label="Demo used" value={`${formatDuration(data.demo.consumedSeconds)} / ${formatDuration(data.demo.totalSeconds)}`} />
                <Detail label="Demo remaining" value={formatDuration(data.demo.remainingSeconds)} />
                <Detail label="Current period" value={paid ? formatDuration(data.currentPeriodSeconds) : "Not subscribed"} />
                <Detail label="Paid time remaining" value={paid ? paidRemaining == null ? "Unlimited" : formatDuration(paidRemaining) : "—"} />
                <Detail label="Extensions received" value={formatDuration(data.extensionsReceived)} />
              </div>
              <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, data.demo.consumedSeconds / Math.max(1, data.demo.totalSeconds + data.demo.extensionSeconds) * 100)}%` }} />
              </div>
            </section>
            <section className="panel p-6">
              <div className="mb-5 flex items-center gap-2">
                <ReceiptText className="size-5 text-primary" />
                <h2 className="font-semibold">Payment</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Detail label="Payment method" value={subscription?.stripe_customer_id ? "Managed securely with Stripe" : "None on file"} />
                <Detail label="Last payment" value={lastPayment ? `${formatMoney(lastPayment.amount_cents, lastPayment.currency)} · ${new Date(lastPayment.occurred_at).toLocaleDateString()}` : "No payments yet"} />
                <Detail label="Next payment" value={subscription?.current_period_end && !subscription.cancel_at_period_end ? new Date(subscription.current_period_end).toLocaleDateString() : "None scheduled"} />
                <Detail label="Payment status" value={lastPayment?.status ?? "No payment"} />
              </div>
            </section>
          </div>

          {user ? <RewardedAdCard userId={user.id} /> : null}

          <section className="panel p-6">
            <h2 className="mb-4 font-semibold">Billing history</h2>
            {data.billingEvents.length ? (
              <ul className="divide-y divide-border">
                {data.billingEvents.map((event) => (
                  <li key={event.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <span>{event.event_type.replaceAll(".", " ")} · {new Date(event.occurred_at).toLocaleDateString()}</span>
                    <span className="font-medium">{formatMoney(event.amount_cents, event.currency)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">No payments yet. Your free demo does not require a card.</p>}
          </section>
        </div>
      </AppShell>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium capitalize">{value}</p></div>;
}
