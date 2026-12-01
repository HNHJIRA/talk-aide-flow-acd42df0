import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Radio, FileText, Clock, MessageSquare, Sparkles, CreditCard } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { formatDuration, PLATFORM_LABELS } from "@/lib/format";
import { getBusinessSnapshot } from "@/lib/billing.functions";
import { getStripeEnvironment } from "@/lib/stripe";
import { hasSubscriptionAccess } from "@/lib/billing.rules";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — InterviewCopilot" },
      { name: "description", content: "Your plan, remaining time, recent meetings and real meeting demo." },
      { property: "og:title", content: "Dashboard — InterviewCopilot" },
      { property: "og:description", content: "Start a live copilot session, understand your usage and review your meeting history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const [business, sessions, resume, questions, profile] = await Promise.all([
        getBusinessSnapshot({ data: { environment: getStripeEnvironment() } }),
        supabase.from("interview_sessions").select("id, title, company_name, target_role, meeting_platform, duration_seconds, created_at, status").order("created_at", { ascending: false }).limit(5),
        supabase.from("documents").select("id, file_name, processing_status").eq("is_primary", true).maybeSingle(),
        supabase.from("detected_questions").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("full_name").maybeSingle(),
      ]);
      return { business, sessions: sessions.data ?? [], resume: resume.data, questionCount: questions.count ?? 0, profile: profile.data };
    },
  });

  const business = data?.business;
  const paid = business?.plan ? hasSubscriptionAccess(business.plan.status, business.plan.current_period_end) : false;
  const usageLimit = business?.plan?.plan?.usage_limit_seconds ?? null;
  const paidRemaining = usageLimit == null ? null : Math.max(0, usageLimit - (business?.currentPeriodSeconds ?? 0));
  const demoExpired = !paid && business?.demo.remainingSeconds === 0;
  const firstName = data?.profile?.full_name?.trim().split(" ")[0];

  return (
    <AppShell>
      <section className="panel relative mb-6 overflow-hidden p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">{paid ? business?.plan?.plan?.name : "Free Plan"}</p>
            <h1 className="text-3xl font-semibold">{firstName ? `Welcome back, ${firstName}.` : "Ready for your next conversation?"}</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">Connect real meeting audio and your microphone. The copilot transcribes both sides, detects questions and streams answers grounded in your actual documents.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild variant="outline" size="lg"><Link to="/new-session" search={{ demo: true }}><Sparkles className="size-4" /> Try Demo</Link></Button>
            <Button asChild size="lg"><Link to="/new-session" search={{ demo: false }}><Radio className="size-4" /> Quick Start Meeting</Link></Button>
          </div>
        </div>
      </section>

      {demoExpired ? <section className="panel mb-6 flex flex-wrap items-center justify-between gap-4 border-warning/40 bg-warning/10 p-5"><div><h2 className="font-semibold text-warning">Your free hour is complete</h2><p className="mt-1 text-sm text-muted-foreground">Upgrade when you are ready, or check Billing for eligible verified rewarded time.</p></div><div className="flex gap-2"><Button asChild variant="outline"><Link to="/billing">View options</Link></Button><Button asChild><Link to="/pricing"><CreditCard className="size-4" /> Upgrade</Link></Button></div></section> : null}

      <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Clock} label={paid ? "Paid time remaining" : "Demo time remaining"} value={paid ? paidRemaining == null ? "Unlimited" : formatDuration(paidRemaining) : formatDuration(business?.demo.remainingSeconds ?? 3600)} detail={paid ? business?.plan?.status : `${formatDuration(business?.demo.consumedSeconds ?? 0)} used`} />
        <Stat icon={Radio} label="Recent sessions" value={(data?.sessions.length ?? 0).toString()} detail="Your latest five meetings" />
        <Stat icon={MessageSquare} label="Questions answered" value={data?.questionCount.toString() ?? "0"} />
        <Stat icon={FileText} label="Primary resume" value={data?.resume?.file_name ? "Ready" : "Not set"} detail={data?.resume?.file_name ?? "Upload one to ground your answers"} />
      </section>

      <section className="panel p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Recent sessions</h2><Link to="/history" className="text-xs text-primary hover:underline">View all</Link></div>
        {isLoading ? <p className="text-sm text-muted-foreground">Loading your meetings…</p> : data?.sessions.length ? (
          <ul className="divide-y divide-border">{data.sessions.map((session) => <li key={session.id}><Link to="/history/$sessionId" params={{ sessionId: session.id }} className="flex items-center justify-between gap-4 py-3 text-sm hover:text-primary"><span className="truncate">{session.title || session.target_role || "Interview session"}{session.company_name ? ` · ${session.company_name}` : ""}</span><span className="shrink-0 text-xs text-muted-foreground">{PLATFORM_LABELS[session.meeting_platform] ?? session.meeting_platform} · {formatDuration(session.duration_seconds)}</span></Link></li>)}</ul>
        ) : <div className="py-8 text-center"><p className="text-sm text-muted-foreground">No sessions yet. Try the real product with a free meeting demo.</p><Button asChild variant="outline" className="mt-4"><Link to="/new-session" search={{ demo: true }}>Start Free Demo</Link></Button></div>}
      </section>
    </AppShell>
  );
}

function Stat({ icon: Icon, label, value, detail }: { icon: typeof Clock; label: string; value: string; detail?: string | undefined }) {
  return <div className="panel p-5"><Icon className="mb-3 size-4 text-primary" /><p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p>{detail ? <p className="mt-1 truncate text-xs capitalize text-muted-foreground">{detail}</p> : null}</div>;
}
