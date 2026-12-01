import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PaymentTestModeBanner } from "@/components/billing/PaymentTestModeBanner";
import { StripeEmbeddedCheckout } from "@/components/billing/StripeEmbeddedCheckout";
import { getBusinessSnapshot, listPublicPlans, validateDiscount } from "@/lib/billing.functions";
import { createPortalSession } from "@/lib/payments.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { useAuth } from "@/hooks/useAuth";
import { formatInterval, formatMoney, type DiscountQuote, type SubscriptionPlan } from "@/lib/billing.types";
import { cn } from "@/lib/utils";
import { hasSubscriptionAccess } from "@/lib/billing.rules";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — InterviewCopilot" },
      { name: "description", content: "Start with a free one-hour real meeting demo, then choose a dynamic Pro subscription." },
      { property: "og:title", content: "Pricing — InterviewCopilot" },
      { property: "og:description", content: "Free demo, transparent Pro pricing, no unexpected charges." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});

function PricingPage() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [interval, setInterval] = useState<"month" | "year" | "week" | "day">("month");
  const [discountCode, setDiscountCode] = useState("");
  const [quote, setQuote] = useState<DiscountQuote | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);
  const [portalBusy, setPortalBusy] = useState(false);
  const { data: plans = [], isLoading, error } = useQuery({ queryKey: ["public-plans"], queryFn: () => listPublicPlans({ data: {} }) });
  const { data: business } = useQuery({
    queryKey: ["business-snapshot"],
    queryFn: () => getBusinessSnapshot({ data: { environment: getStripeEnvironment() } }),
    enabled: Boolean(user),
  });
  const visiblePlans = useMemo(() => plans.filter((plan) => plan.interval_unit === interval), [plans, interval]);
  const monthly = plans.find((plan) => plan.interval_unit === "month");
  const annual = plans.find((plan) => plan.interval_unit === "year");
  const annualSavings = monthly && annual && monthly.price_cents > 0
    ? Math.max(0, Math.round((1 - annual.price_cents / (monthly.price_cents * 12)) * 100))
    : 0;

  const applyDiscount = async (plan: SubscriptionPlan) => {
    if (!user) { toast.message("Sign in to validate a discount securely."); return; }
    if (!discountCode.trim()) { setQuote(null); return; }
    setQuoteBusy(true);
    try {
      const result = await validateDiscount({ data: { planId: plan.id, code: discountCode } });
      setQuote(result);
      if (!result.valid) toast.error(result.message);
      else toast.success(result.message);
    } finally { setQuoteBusy(false); }
  };

  const choosePlan = async (plan: SubscriptionPlan) => {
    if (!user) { void navigate({ to: "/auth", search: { mode: "signup" } }); return; }
    if (business?.plan && hasSubscriptionAccess(business.plan.status, business.plan.current_period_end)) {
      setPortalBusy(true);
      const result = await createPortalSession({ data: { environment: getStripeEnvironment(), returnUrl: `${window.location.origin}/billing` } });
      setPortalBusy(false);
      if ("error" in result) toast.error(result.error);
      else window.open(result.url, "_blank", "noopener,noreferrer");
      return;
    }
    setCheckoutPlan(plan);
  };

  const features = [...new Set(visiblePlans.flatMap((plan) => plan.features))];

  return (
    <main className="min-h-screen">
      <PaymentTestModeBanner />
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <Link to="/" className="font-sans text-lg font-semibold">Interview<span className="text-primary">Copilot</span></Link>
        <div className="flex gap-2">
          <Button asChild variant="ghost" size="sm"><Link to={user ? "/dashboard" : "/auth"}>{authLoading ? "Account" : user ? "Dashboard" : "Sign in"}</Link></Button>
          {!user ? <Button asChild size="sm"><Link to="/auth" search={{ mode: "signup" }}>Start free</Link></Button> : null}
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-6 pb-12 pt-10 text-center">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary"><Sparkles className="size-3.5" /> Free first. No card for your demo.</p>
        <h1 className="text-balance text-4xl font-semibold md:text-5xl">Simple pricing for better conversations.</h1>
        <p className="mx-auto mt-5 max-w-2xl text-muted-foreground">Test the real product for one hour. Upgrade only when you choose—there are never unexpected charges.</p>
        <div className="mt-8 inline-flex rounded-xl border border-border bg-card p-1">
          {(["month", "year"] as const).map((unit) => (
            <button key={unit} onClick={() => { setInterval(unit); setQuote(null); }} className={cn("rounded-lg px-5 py-2 text-sm transition-colors", interval === unit ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>
              {unit === "month" ? "Monthly" : "Annual"}{unit === "year" && annualSavings > 0 ? ` · Save ${annualSavings}%` : ""}
            </button>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-6 pb-10">
        <div className="panel mx-auto mb-8 flex max-w-xl flex-col gap-3 p-4 sm:flex-row">
          <Input aria-label="Discount code" placeholder="Discount code (optional)" value={discountCode} onChange={(event) => { setDiscountCode(event.target.value.toUpperCase()); setQuote(null); }} />
          <Button variant="outline" disabled={quoteBusy || !visiblePlans[0]} onClick={() => visiblePlans[0] && void applyDiscount(visiblePlans[0])}>{quoteBusy ? "Checking…" : "Apply code"}</Button>
        </div>
        {isLoading ? <p className="text-center text-muted-foreground">Loading current plans…</p> : null}
        {error ? <p className="text-center text-destructive">Plans could not be loaded: {error instanceof Error ? error.message : "Please refresh."}</p> : null}
        <div className="grid gap-5 md:grid-cols-2">
          <article className="panel flex flex-col p-7">
            <p className="text-sm font-medium text-muted-foreground">Free Demo</p>
            <p className="mt-4 text-4xl font-semibold">$0</p>
            <p className="mt-1 text-sm text-muted-foreground">One hour total per user</p>
            <ul className="mt-6 flex-1 space-y-3 text-sm">
              {["Real meeting connection", "Real transcription and answers", "Translation and interpreter where applicable", "No payment details required"].map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" />{feature}</li>)}
            </ul>
            <Button asChild variant="outline" className="mt-7"><Link to={user ? "/new-session" : "/auth"} {...(user ? { search: { demo: true } } : { search: { mode: "signup" } })}>Start Free Demo</Link></Button>
          </article>
          {visiblePlans.map((plan) => {
            const activeQuote = quote?.valid && quote.originalCents === plan.price_cents ? quote : null;
            const current = business?.plan?.plan_id === plan.id && ["active", "trialing"].includes(business.plan.status);
            return (
              <article key={plan.id} className={cn("panel relative flex flex-col p-7", plan.is_recommended && "border-primary shadow-glow")}>
                {plan.is_recommended ? <span className="absolute right-5 top-5 rounded-full bg-primary px-2.5 py-1 text-[10px] font-semibold text-primary-foreground">RECOMMENDED</span> : null}
                <p className="text-sm font-medium text-muted-foreground">{plan.name}</p>
                {activeQuote ? <div className="mt-4"><p className="text-sm text-muted-foreground line-through">{formatMoney(activeQuote.originalCents, plan.currency)}</p><p className="text-4xl font-semibold">{formatMoney(activeQuote.finalCents, plan.currency)}</p><p className="text-xs text-success">You save {formatMoney(activeQuote.discountCents, plan.currency)}</p></div> : <p className="mt-4 text-4xl font-semibold">{formatMoney(plan.price_cents, plan.currency)}</p>}
                <p className="mt-1 text-sm text-muted-foreground">per {formatInterval(plan.interval_unit, plan.interval_count)}</p>
                <p className="mt-4 text-sm text-muted-foreground">{plan.description}</p>
                <ul className="mt-6 flex-1 space-y-3 text-sm">{plan.features.map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-success" />{feature}</li>)}</ul>
                <Button className="mt-7" disabled={portalBusy || current || !plan.stripe_price_id} onClick={() => void choosePlan(plan)}>{current ? "Current plan" : portalBusy ? "Opening…" : business?.plan ? "Manage or change plan" : plan.stripe_price_id ? `Choose ${plan.name}` : "Checkout not configured"}</Button>
              </article>
            );
          })}
        </div>
        {!isLoading && !visiblePlans.length ? <p className="panel p-6 text-center text-sm text-muted-foreground">No plans are currently offered for this billing interval.</p> : null}
      </section>

      {features.length ? <section className="mx-auto max-w-3xl px-6 pb-20"><div className="panel p-6"><h2 className="mb-4 font-semibold">Plan comparison</h2><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b border-border text-left"><th className="py-2">Feature</th>{visiblePlans.map((plan) => <th key={plan.id} className="py-2">{plan.name}</th>)}</tr></thead><tbody>{features.map((feature) => <tr key={feature} className="border-b border-border/60"><td className="py-3 pr-4">{feature}</td>{visiblePlans.map((plan) => <td key={plan.id}>{plan.features.includes(feature) ? <Check className="size-4 text-success" /> : "—"}</td>)}</tr>)}</tbody></table></div></div></section> : null}

      <Dialog open={Boolean(checkoutPlan)} onOpenChange={(open) => !open && setCheckoutPlan(null)}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Complete your subscription</DialogTitle><DialogDescription>Secure embedded checkout. Your plan activates only after verified payment.</DialogDescription></DialogHeader>
          {checkoutPlan ? <StripeEmbeddedCheckout key={`${checkoutPlan.id}-${quote?.code ?? "none"}`} planId={checkoutPlan.id} {...(quote?.valid ? { discountCode: quote.code } : {})} /> : null}
        </DialogContent>
      </Dialog>
    </main>
  );
}
