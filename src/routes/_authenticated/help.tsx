import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/help")({
  head: () => ({ meta: [
    { title: "Help — InterviewCopilot" },
    { name: "description", content: "Set up meeting audio, use the free demo, and manage your InterviewCopilot account." },
    { property: "og:title", content: "Help — InterviewCopilot" },
    { property: "og:description", content: "Practical guidance for meetings, demo usage and billing." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: HelpPage,
});

function HelpPage() {
  return <AppShell title="Help"><div className="grid max-w-3xl gap-6">
    <section className="panel p-6"><h2 className="font-semibold">Start a real demo</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Choose Try Demo, connect a real Google Meet, Zoom, Teams, or microphone source, then select Go live. The demo uses the same transcription and answer pipeline as a paid session—there is no simulated transcript.</p><Button asChild className="mt-4"><Link to="/new-session" search={{ demo: true }}>Try Demo</Link></Button></section>
    <section className="panel p-6"><h2 className="font-semibold">Meeting audio</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">For browser meetings, share the meeting tab with tab audio enabled. For Zoom or Teams Desktop, pair the desktop companion. Keep your microphone connected separately so the copilot can distinguish you from the interviewer.</p></section>
    <section className="panel p-6"><h2 className="font-semibold">Free time and subscriptions</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Your one-hour demo is tracked securely and cannot be reset by refreshing or signing out. Visit Billing for remaining time, renewal status, plan changes, cancellation, and verified reward availability.</p><Button asChild variant="outline" className="mt-4"><Link to="/billing">Open Billing</Link></Button></section>
    <section className="panel p-6"><h2 className="font-semibold">Private assistance</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">Use InterviewCopilot only where AI assistance is permitted. Raw audio is not stored; your meeting records remain private to your account.</p></section>
  </div></AppShell>;
}
