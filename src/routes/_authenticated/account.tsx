import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { getBusinessSnapshot } from "@/lib/billing.functions";
import { getStripeEnvironment } from "@/lib/stripe";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Account & security — InterviewCopilot" },
      { name: "description", content: "Manage your name, email, password, account status and subscription." },
      { property: "og:title", content: "Account & security — InterviewCopilot" },
      { property: "og:description", content: "Manage your InterviewCopilot identity, security and billing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { data: profile } = useQuery({
    queryKey: ["profile"],
    queryFn: async () => (await supabase.from("profiles").select("full_name").maybeSingle()).data,
  });
  const { data: business } = useQuery({
    queryKey: ["business-snapshot"],
    queryFn: () => getBusinessSnapshot({ data: { environment: getStripeEnvironment() } }),
  });

  useEffect(() => {
    setName(profile?.full_name ?? "");
    setEmail(user?.email ?? "");
  }, [profile, user]);

  const saveName = async () => {
    if (!user) return;
    setBusy("name");
    const { error } = await supabase.from("profiles").update({ full_name: name.trim() }).eq("user_id", user.id);
    setBusy(null);
    if (error) toast.error(error.message);
    else { toast.success("Profile updated"); void queryClient.invalidateQueries({ queryKey: ["profile"] }); }
  };

  const changeEmail = async () => {
    setBusy("email");
    const { error } = await supabase.auth.updateUser({ email: email.trim() });
    setBusy(null);
    if (error) toast.error(error.message);
    else toast.success("Check both email addresses to confirm the change. Your current email remains active until then.");
  };

  const changePassword = async () => {
    setBusy("password");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(null);
    if (error) toast.error(error.message);
    else { toast.success("Password updated"); setPassword(""); }
  };

  return (
    <AppShell title="Account">
      <div className="grid max-w-4xl gap-6">
        <section className="panel grid gap-4 p-6">
          <div><h2 className="font-semibold">Profile</h2><p className="mt-1 text-sm text-muted-foreground">Your name personalizes the dashboard.</p></div>
          <div className="space-y-2"><Label htmlFor="account-name">Full name</Label><Input id="account-name" value={name} onChange={(event) => setName(event.target.value)} /></div>
          <div><Button disabled={busy === "name"} onClick={() => void saveName()}>{busy === "name" ? "Saving…" : "Save profile"}</Button></div>
        </section>

        <section className="panel grid gap-4 p-6">
          <div><h2 className="font-semibold">Email & security</h2><p className="mt-1 text-sm text-muted-foreground">Email changes require confirmation. Password changes use your authenticated session.</p></div>
          <div className="space-y-2"><Label htmlFor="account-email">Email</Label><Input id="account-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></div>
          <div><Button variant="outline" disabled={busy === "email" || !email.includes("@")} onClick={() => void changeEmail()}>{busy === "email" ? "Requesting…" : "Change email"}</Button></div>
          <div className="space-y-2 border-t border-border pt-4"><Label htmlFor="new-password">New password</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /></div>
          <div><Button variant="outline" disabled={busy === "password" || password.length < 8} onClick={() => void changePassword()}>{busy === "password" ? "Updating…" : "Update password"}</Button></div>
        </section>

        <section className="panel flex flex-wrap items-center justify-between gap-4 p-6">
          <div><h2 className="font-semibold">Plan & preferences</h2><p className="mt-1 text-sm text-muted-foreground">{business?.plan?.plan?.name ?? "Free Plan"} · Account {business?.accountStatus ?? "active"}</p></div>
          <div className="flex gap-2"><Button asChild variant="outline"><Link to="/settings">Answer settings</Link></Button><Button asChild><Link to="/billing">Subscription & billing</Link></Button></div>
        </section>
      </div>
    </AppShell>
  );
}
