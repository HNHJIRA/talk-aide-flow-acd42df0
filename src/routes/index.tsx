import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Mic, Radio, Sparkles, ShieldCheck, FileText, Gauge, Languages, ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MacDownloadButton } from "@/components/download/MacDownloadButton";
import { useAuth } from "@/hooks/useAuth";
import { listPublicPlans } from "@/lib/billing.functions";
import { formatMoney } from "@/lib/billing.types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "InterviewCopilot — Real-time AI meeting copilot" },
      { name: "description", content: "Live transcription, automatic question detection, resume-grounded answers and translation for Meet, Zoom and Teams. Start with a free real-meeting hour." },
      { property: "og:title", content: "InterviewCopilot — Real-time AI meeting copilot" },
      { property: "og:description", content: "Real-time transcription, grounded answers and translation. Try the complete product free for one hour." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { icon: Radio, title: "Every meeting, one intelligent layer", body: "Connect Google Meet through the macOS companion, Teams Web in the browser, or Zoom and Teams Desktop through the native companion. Your microphone remains a separate stream." },
  { icon: Mic, title: "Speaker-aware by design", body: "Interviewer and candidate audio stay independent, with mixed-audio voice labeling and reliable all-remote fallback when identities are uncertain." },
  { icon: Sparkles, title: "Answers at conversation speed", body: "Stabilized speech, speculative retrieval and streaming generation help grounded answers arrive without breaking your flow." },
  { icon: FileText, title: "Your experience, never invented", body: "Relevant resume sections, project context and meeting facts ground every answer. The copilot is instructed not to fabricate employers, results or experience." },
  { icon: Languages, title: "Translation and voice interpretation", body: "Follow conversations across languages with real-time text translation and an additive voice interpreter when you need it." },
  { icon: ShieldCheck, title: "Private by default", body: "Raw audio is never stored. Your documents, transcripts, answers and billing data are isolated to your account." },
];

function Landing() {
  const { user } = useAuth();
  const { data: plans = [] } = useQuery({ queryKey: ["public-plans"], queryFn: () => listPublicPlans({ data: {} }) });
  const monthly = plans.filter((plan) => plan.interval_unit === "month").sort((a, b) => a.price_cents - b.price_cents)[0];

  return (
    <main className="min-h-screen overflow-hidden">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <Link to="/" className="font-sans text-lg font-semibold tracking-tight">Interview<span className="text-primary">Copilot</span></Link>
        <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex"><a href="#product" className="hover:text-foreground">Product</a><Link to="/pricing" className="hover:text-foreground">Pricing</Link><Link to="/download" className="hover:text-foreground">Companion</Link></nav>
        <div className="flex items-center gap-2"><Button asChild variant="ghost" size="sm"><Link to={user ? "/dashboard" : "/auth"}>{user ? "Dashboard" : "Sign in"}</Link></Button><Button asChild size="sm"><Link to={user ? "/new-session" : "/auth"} {...(user ? { search: { demo: true } } : { search: { mode: "signup" } })}>Start free</Link></Button></div>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:pt-24">
        <div className="hero-orb pointer-events-none absolute -left-40 top-0 -z-10 size-96 rounded-full bg-primary/15 blur-3xl" />
        <div className="reveal-up">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-muted-foreground"><span className="size-1.5 rounded-full bg-success live-dot" /> Meet · Zoom · Teams · Mic only</p>
          <h1 className="text-balance text-5xl font-semibold leading-[1.03] md:text-7xl">Clarity when the conversation is <span className="text-primary">live.</span></h1>
          <p className="mt-7 max-w-xl text-lg leading-relaxed text-muted-foreground">InterviewCopilot listens, understands and streams resume-grounded answers in real time—while translation and a private overlay keep you in control.</p>
          <div className="mt-9 flex flex-wrap gap-3"><Button asChild size="lg" className="shadow-glow"><Link to={user ? "/new-session" : "/auth"} {...(user ? { search: { demo: true } } : { search: { mode: "signup" } })}>Start free — 60 minutes <ArrowRight className="size-4" /></Link></Button><Button asChild size="lg" variant="outline"><Link to="/pricing">See pricing</Link></Button></div>
          <p className="mt-5 flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="size-3.5 text-success" /> Real meeting. Real transcription. No card required.</p>
        </div>

        <div className="float-slow relative">
          <div className="absolute -inset-8 -z-10 rounded-full bg-accent/10 blur-3xl" />
          <div className="panel overflow-hidden shadow-panel">
            <div className="flex items-center justify-between border-b border-border px-5 py-4"><div className="flex items-center gap-2"><span className="size-2 rounded-full bg-success live-dot" /><span className="text-xs font-medium">Live product preview</span></div><span className="font-mono text-xs text-muted-foreground">00:18:42</span></div>
            <div className="grid min-h-[360px] gap-4 p-5 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-surface p-4"><p className="mb-4 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Live transcript</p><div className="space-y-4 text-sm"><p><span className="mr-2 text-xs font-semibold text-primary">INTERVIEWER</span>Tell me about a difficult project you owned.</p><p className="text-muted-foreground"><span className="mr-2 text-xs font-semibold text-accent">YOU</span>I led the migration of our customer dashboard…</p></div></div>
              <div className="rounded-xl border border-primary/30 bg-primary/[0.06] p-4"><p className="mb-4 text-[10px] font-semibold uppercase tracking-widest text-primary">Grounded answer</p><p className="text-sm leading-relaxed">“I owned the migration end to end. I started by mapping the highest-risk user flows, then…”</p><div className="mt-5 flex items-center gap-2 text-[10px] text-muted-foreground"><FileText className="size-3" /> Resume · Project context</div><div className="mt-4 h-1 w-2/3 animate-pulse rounded-full bg-primary/40" /></div>
            </div>
          </div>
        </div>
      </section>

      <section id="product" className="mx-auto max-w-7xl px-6 pb-24"><div className="mb-10 max-w-2xl"><p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">Built for the whole conversation</p><h2 className="text-3xl font-semibold md:text-4xl">Production depth without the friction.</h2></div><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{FEATURES.map((feature) => <article key={feature.title} className="panel feature-card p-6"><feature.icon className="mb-4 size-5 text-primary" /><h3 className="mb-2 text-base font-semibold">{feature.title}</h3><p className="text-sm leading-relaxed text-muted-foreground">{feature.body}</p></article>)}</div></section>

      <section className="mx-auto max-w-7xl px-6 pb-24"><div className="panel relative overflow-hidden p-8 md:p-12"><div className="pointer-events-none absolute -right-20 -top-20 size-72 rounded-full bg-primary/10 blur-3xl" /><div className="relative flex flex-wrap items-center justify-between gap-8"><div className="max-w-xl"><p className="text-xs font-semibold uppercase tracking-widest text-primary">Free first</p><h2 className="mt-3 text-3xl font-semibold">Prove it in your next real meeting.</h2><p className="mt-4 text-sm leading-relaxed text-muted-foreground">Your free hour uses the complete meeting pipeline—not a scripted demo. Continue with a plan only when it earns its place.</p></div><div className="min-w-64"><p className="text-sm text-muted-foreground">Pro plans from</p><p className="mt-1 text-4xl font-semibold">{monthly ? formatMoney(monthly.price_cents, monthly.currency) : "$2"}<span className="text-base font-normal text-muted-foreground"> / month</span></p><Button asChild className="mt-5"><Link to="/pricing">Compare plans <ArrowRight className="size-4" /></Link></Button></div></div></div></section>

      <section className="mx-auto max-w-7xl px-6 pb-24"><div className="panel flex flex-wrap items-center justify-between gap-6 p-6"><div><h2 className="text-base font-semibold">InterviewCopilot Desktop Companion</h2><p className="mt-1 text-sm text-muted-foreground">Native Zoom and Teams Desktop audio, private overlay, and interpreter output. Apple Silicon · macOS 13+</p></div><MacDownloadButton /></div></section>

      <footer className="border-t border-border px-6 py-8"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground"><p>InterviewCopilot — use it where AI assistance is allowed.</p><div className="flex gap-5"><Link to="/pricing" className="hover:text-foreground">Pricing</Link><Link to="/download" className="hover:text-foreground">Download companion</Link></div></div></footer>
    </main>
  );
}
