import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import * as api from "@/lib/admin.functions";

export const adminPages = {
  overview: "Overview", users: "Users", sessions: "Sessions", subscriptions: "Subscriptions",
  plans: "Plans", discounts: "Discounts", ads: "Ads", analytics: "Analytics", settings: "Settings",
} as const;
type Page = keyof typeof adminPages;
type Overview = Awaited<ReturnType<typeof api.getAdminOverview>>;
type Plan = Awaited<ReturnType<typeof api.listAdminPlans>>[number];
type Discount = Awaited<ReturnType<typeof api.listAdminDiscounts>>[number];
type PlanInput = api.AdminPlanInput;
type DiscountInput = api.AdminDiscountInput;
type RewardInput = { enabled: boolean; provider: string; extensionSeconds: number };
const key = (name: string) => ["admin-business", name];
const message = (e: unknown) => e instanceof Error ? e.message : "The request could not be completed.";
const date = (v: string | null) => v ? new Date(v).toLocaleString() : "—";
const money = (cents: number, currency: string) => {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100); }
  catch { return `${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`; }
};
const currencies = (values: Record<string, number>) => Object.entries(values).map(([c, n]) => money(n, c)).join(" · ") || "No paid revenue";
function Note({ children }: { children: ReactNode }) { return <p className="text-sm text-muted-foreground">{children}</p>; }
function Failure({ error, retry }: { error: unknown; retry?: () => void }) {
  const denied = /administrator access required|unauthorized|forbidden|not authenticated/i.test(message(error));
  return <Alert variant="destructive"><AlertTitle>{denied ? "Administrator access required" : "Unable to complete request"}</AlertTitle><AlertDescription><p role="alert">{denied ? "You do not have permission to view this administration page." : message(error)}</p>{retry && !denied && <Button variant="outline" className="mt-3" onClick={retry}>Try again</Button>}</AlertDescription></Alert>;
}
function Metrics({ items }: { items: [string, ReactNode][] }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{items.map(([label, value]) => <Card key={label}><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{value}</CardContent></Card>)}</div>;
}
function Grid<T>({ rows, columns, id }: { rows: T[]; columns: [string, (row: T) => ReactNode][]; id: (row: T) => string }) {
  if (!rows.length) return <Card><CardContent className="py-10 text-center text-muted-foreground">No records match this view.</CardContent></Card>;
  return <div className="overflow-x-auto rounded-lg border bg-card"><Table><TableHeader><TableRow>{columns.map(([label]) => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader><TableBody>{rows.map(row => <TableRow key={id(row)}>{columns.map(([label, render]) => <TableCell key={label}>{render(row)}</TableCell>)}</TableRow>)}</TableBody></Table></div>;
}
function Data<T>({ name, load, children }: { name: string; load: () => Promise<T>; children: (data: T) => ReactNode }) {
  const q = useQuery({ queryKey: key(name), queryFn: load, retry: false });
  if (q.isPending) return <p role="status" className="py-10 text-muted-foreground">Loading {name}…</p>;
  if (q.isError) return <Failure error={q.error} retry={() => void q.refetch()} />;
  return <div className="space-y-6">{children(q.data)}</div>;
}
function useSave<T>(save: (data: T) => Promise<unknown>, done?: () => void) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: async (data: T) => {
    const result = await save(data);
    if (result && typeof result === "object" && "error" in result && result.error) throw new Error(String(result.error));
    return result;
  }, onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["admin-business"] }); done?.(); } });
}
export function AdminBusiness({ page }: { page: Page }) {
  const gate = useQuery({ queryKey: key("overview"), queryFn: () => api.getAdminOverview(), retry: false, staleTime: 0 });
  return <AppShell title={`Admin · ${adminPages[page]}`}><div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-8">
    <header><p className="text-sm font-medium text-muted-foreground">Business administration</p><h1 className="mt-1 text-3xl font-semibold tracking-tight">{adminPages[page]}</h1></header>
    {gate.isPending ? <p role="status">Checking administrator access…</p> : gate.isError ? <Failure error={gate.error} retry={() => void gate.refetch()} /> : <>
      <nav aria-label="Administration" className="flex flex-wrap gap-2">{(Object.keys(adminPages) as Page[]).map(p => <Button key={p} variant={p === page ? "secondary" : "ghost"} size="sm" asChild><Link to={p === "overview" ? "/admin" : `/admin/${p}`} aria-current={p === page ? "page" : undefined}>{adminPages[p]}</Link></Button>)}<Button variant="ghost" size="sm" asChild><Link to="/admin/desktop-releases">Desktop releases</Link></Button></nav>
      <PageContent page={page} overview={gate.data} />
    </>}
  </div></AppShell>;
}
function PageContent({ page, overview: o }: { page: Page; overview: Overview }) {
  switch (page) {
    case "overview": return <div className="space-y-6"><Metrics items={[["Registered users", o.totalUsers], ["New today", o.newToday], ["New in 7 days", o.newThisWeek], ["New this month", o.newThisMonth], ["Active users · 30 days", o.activeUsers], ["Active / trialing subscriptions", o.activeSubscriptions], ["Sessions", o.totalSessions], ["Paid revenue", currencies(o.revenueByCurrency)], ["Ad impressions", o.adImpressions], ["Granted rewards", o.adRewards], ["Demo usage · minutes", Math.round(o.demoSeconds / 60)]]} /><Note>Revenue and subscription aggregates are limited by the server's query caps. Paid-user counts are unique by account; revenue remains separated by currency.</Note></div>;
    case "users": return <Data name="users" load={() => api.listAdminUsers()}>{rows => <Users rows={rows} />}</Data>;
    case "sessions": return <Data name="sessions" load={() => api.listAdminSessions()}>{rows => <><Note>Latest 500 sessions. Metadata only; session titles, transcripts, recordings, prompts and responses are not displayed.</Note><Grid rows={rows} id={r => r.id} columns={[["Session", r => <span className="font-mono text-xs">{r.id}</span>], ["User", r => r.email], ["Platform", r => r.meeting_platform || "—"], ["Status", r => <Badge variant="outline">{r.status}</Badge>], ["Access", r => r.access_type], ["Environment", r => r.payment_environment || "—"], ["Duration", r => `${r.duration_seconds} sec`], ["Credits used", r => r.credits_used], ["Created", r => date(r.created_at)], ["Started", r => date(r.started_at)], ["Ended", r => date(r.ended_at)]]} /></>}</Data>;
    case "subscriptions": return <Data name="subscriptions" load={() => api.listAdminSubscriptions()}>{rows => <Subscriptions rows={rows} />}</Data>;
    case "plans": return <Data name="plans" load={() => api.listAdminPlans()}>{rows => <Plans rows={rows} />}</Data>;
    case "discounts": return <Data name="discounts" load={async () => ({ discounts: await api.listAdminDiscounts(), plans: await api.listAdminPlans() })}>{data => <Discounts rows={data.discounts} plans={data.plans} />}</Data>;
    case "ads": return <Data name="ads" load={() => api.listAdminAds()}>{data => <><Note>Provider-neutral audit data only. No fake ads, simulated impressions, or manual reward grants. Latest 500 events and rewards.</Note><Metrics items={[["Loaded events", data.events.length], ["Loaded rewards", data.rewards.length], ["Granted rewards", data.rewards.filter(r => r.status === "granted").length]]} /><h2 className="text-xl font-semibold">Events</h2><Grid rows={data.events} id={r => r.id} columns={[["Event", r => r.id], ["Provider", r => r.provider], ["Type", r => r.event_type], ["User ID", r => r.user_id], ["Session ID", r => r.session_id || "—"], ["Created", r => date(r.created_at)]]} /><h2 className="text-xl font-semibold">Rewards</h2><Grid rows={data.rewards} id={r => r.id} columns={[["Reward", r => r.id], ["User ID", r => r.user_id], ["Status", r => <Badge variant="outline">{r.status}</Badge>], ["Seconds", r => r.seconds_granted], ["Created", r => date(r.created_at)]]} /></>}</Data>;
    case "analytics": return <Data name="analytics" load={async () => ({ analytics: await api.getAdminAnalytics(), subscriptions: await api.listAdminSubscriptions() })}>{data => <Analytics data={data.analytics} subscriptions={data.subscriptions} />}</Data>;
    case "settings": return <Data name="settings" load={() => api.getAdminSettings()}>{rows => <Settings rows={rows} />}</Data>;
  }
}
function Users({ rows }: { rows: Awaited<ReturnType<typeof api.listAdminUsers>> }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [target, setTarget] = useState<(typeof rows)[number] | null>(null);
  const [reason, setReason] = useState("");
  const mutation = useSave((data: { userId: string; status: "active" | "suspended"; reason: string }) => api.setAccountStatus({ data }), () => { setTarget(null); setReason(""); });
  const filtered = rows.filter(r => `${r.name ?? ""} ${r.email} ${r.id} ${r.plan}`.toLowerCase().includes(search.toLowerCase()) && (status === "all" || r.accountStatus === status));
  return <><Note>Up to 500 auth accounts; related usage is subject to server limits. No payment instruments or meeting content are displayed.</Note><div className="flex flex-wrap gap-3"><Input className="max-w-sm" aria-label="Search users" placeholder="Search name, email, ID or plan" value={search} onChange={e => setSearch(e.target.value)} /><select aria-label="Account status" className="rounded-md border bg-background px-3 text-sm" value={status} onChange={e => setStatus(e.target.value)}><option value="all">All accounts</option><option value="active">Active</option><option value="suspended">Suspended</option></select></div><Note>{filtered.length} matching accounts</Note><Grid rows={filtered} id={r => r.id} columns={[["User", r => <><p className="font-medium">{r.name || "Unnamed"}</p><p className="text-muted-foreground">{r.email}</p></>], ["Account", r => <Badge variant="outline">{r.accountStatus}</Badge>], ["Plan / subscription", r => `${r.plan} · ${r.subscriptionStatus}`], ["Registered", r => date(r.registeredAt)], ["Last active", r => date(r.lastActiveAt)], ["Sessions", r => r.sessions], ["Usage", r => `${Math.round(r.usageSeconds / 60)} min`], ["Revenue", r => currencies(r.revenueByCurrency)], ["Action", r => <Button size="sm" variant="outline" onClick={() => { mutation.reset(); setReason(""); setTarget(r); }}>{r.accountStatus === "suspended" ? "Reactivate" : "Suspend"}</Button>]]} />
    <Dialog open={!!target} onOpenChange={open => { if (!open && !mutation.isPending) setTarget(null); }}><DialogContent><DialogHeader><DialogTitle>{target?.accountStatus === "suspended" ? "Reactivate account" : "Suspend account"}</DialogTitle><DialogDescription>Confirm the status change for {target?.email}. This does not cancel a subscription.</DialogDescription></DialogHeader><form className="space-y-4" onSubmit={e => { e.preventDefault(); if (target) mutation.mutate({ userId: target.id, status: target.accountStatus === "suspended" ? "active" : "suspended", reason }); }}>{target?.accountStatus !== "suspended" && <div className="space-y-2"><Label htmlFor="suspension-reason">Reason (optional)</Label><Textarea id="suspension-reason" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></div>}{mutation.isError && <Failure error={mutation.error} />}<Button disabled={mutation.isPending} type="submit">{mutation.isPending ? "Saving…" : "Confirm change"}</Button></form></DialogContent></Dialog>
  </>;
}
type Subscription = Awaited<ReturnType<typeof api.listAdminSubscriptions>>[number];
function subscriptionMetrics(rows: Subscription[]) {
  const mrr: Record<string, number> = {};
  for (const r of rows.filter(r => ["active", "trialing"].includes(r.status))) {
    const months = r.interval_unit === "year" ? r.interval_count * 12 : r.interval_unit === "week" ? r.interval_count * 12 / 52 : r.interval_unit === "day" ? r.interval_count * 12 / 365 : r.interval_count;
    mrr[r.currency] = (mrr[r.currency] ?? 0) + r.price_cents / Math.max(months, 1 / 365);
  }
  return mrr;
}
function Subscriptions({ rows }: { rows: Subscription[] }) {
  const [status, setStatus] = useState("all");
  return <><Metrics items={[["Loaded subscriptions", rows.length], ["Active / trialing", rows.filter(r => ["active", "trialing"].includes(r.status)).length], ["Cancelled", rows.filter(r => r.status === "cancelled").length], ["Estimated MRR by currency", currencies(subscriptionMetrics(rows))]]} /><Note>Latest 1,000 subscriptions. MRR normalizes recurring prices and includes trials; it is not collected revenue. Sandbox and live records are included. Customer and payment-provider identifiers are not displayed.</Note><Label htmlFor="subscription-status">Subscription status</Label><select id="subscription-status" className="rounded-md border bg-background p-2 text-sm" value={status} onChange={e => setStatus(e.target.value)}><option value="all">All statuses</option>{Array.from(new Set(rows.map(r => r.status))).sort().map(s => <option key={s}>{s}</option>)}</select><Grid rows={rows.filter(r => status === "all" || r.status === status)} id={r => r.id} columns={[["Subscription", r => r.id], ["Plan", r => (r.plan as { name?: string } | null)?.name || "Unassigned"], ["Status", r => <Badge variant="outline">{r.status}</Badge>], ["Recurring price", r => `${money(r.price_cents, r.currency)} / ${r.interval_count} ${r.interval_unit}`], ["Environment", r => r.environment], ["Period end", r => date(r.current_period_end)], ["Cancellation", r => r.cancel_at_period_end ? "At period end" : date(r.cancelled_at)]]} /></>;
}

type Field = { key: string; label: string; kind?: "number" | "boolean" | "lines" | "date" | "text" | "plans"; nullable?: boolean; options?: string[]; min?: number; max?: number; step?: number; maxLength?: number };
const planFields: Field[] = [
  { key: "name", label: "Name", maxLength: 120 }, { key: "description", label: "Description", nullable: true, maxLength: 1000 },
  { key: "intervalUnit", label: "Billing interval", options: ["day", "week", "month", "year"] }, { key: "intervalCount", label: "Interval count", kind: "number", min: 1, max: 52 },
  { key: "priceCents", label: "Price (cents)", kind: "number", min: 0, max: 100000000 }, { key: "currency", label: "Currency (lowercase ISO code)", maxLength: 3 },
  { key: "features", label: "Features (one per line; at most 30)", kind: "lines" },
  { key: "usageLimitSeconds", label: "Total usage limit (seconds)", kind: "number", nullable: true, min: 0 },
  { key: "sessionLimit", label: "Session count limit", kind: "number", nullable: true, min: 0 },
  { key: "sessionDurationLimitSeconds", label: "Session duration limit (seconds)", kind: "number", nullable: true, min: 1 },
  { key: "status", label: "Status", options: ["draft", "active", "inactive", "archived"] },
  { key: "displayOrder", label: "Display order", kind: "number", min: 0, max: 10000 }, { key: "isRecommended", label: "Recommended", kind: "boolean" },
  { key: "stripePriceId", label: "Stripe price lookup key", nullable: true }, { key: "stripeProductId", label: "Stripe product ID", nullable: true },
  { key: "environment", label: "Stripe environment", options: ["sandbox", "live"] },
];
const discountFields: Field[] = [
  { key: "code", label: "Code", maxLength: 60 }, { key: "active", label: "Active", kind: "boolean" },
  { key: "discountType", label: "Discount type", options: ["percentage", "fixed"] },
  { key: "percentage", label: "Percentage (percentage discounts)", kind: "number", nullable: true, min: 0.01, max: 100, step: 0.01 },
  { key: "amountCents", label: "Amount in cents (fixed discounts)", kind: "number", nullable: true, min: 1 },
  { key: "currency", label: "Currency (lowercase ISO code)", nullable: true, maxLength: 3 },
  { key: "startsAt", label: "Starts at (local time)", kind: "date", nullable: true }, { key: "expiresAt", label: "Expires at (local time)", kind: "date", nullable: true },
  { key: "usageLimit", label: "Total usage limit", kind: "number", nullable: true, min: 0 },
  { key: "perUserLimit", label: "Per-user limit", kind: "number", min: 1, max: 100 },
  { key: "minimumAmountCents", label: "Minimum amount (cents)", kind: "number", min: 0 },
  { key: "planIds", label: "Applicable plans (none means all plans)", kind: "plans" },
];
function FormFields({ fields, initial, plans = [] }: { fields: Field[]; initial: object; plans?: Plan[] }) {
  const values = initial as Record<string, unknown>;
  return <div className="grid gap-4 sm:grid-cols-2">{fields.map(f => {
    const v = values[f.key];
    let value = v == null ? "" : String(v);
    if (f.kind === "date" && value) { const d = new Date(value); value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); }
    return <div key={f.key} className={f.kind === "lines" || f.kind === "plans" ? "space-y-2 sm:col-span-2" : "space-y-2"}><Label htmlFor={`admin-${f.key}`}>{f.label}</Label>{f.kind === "boolean" ? <div><input id={`admin-${f.key}`} name={f.key} type="checkbox" defaultChecked={Boolean(v)} className="size-4 accent-primary" /></div> : f.kind === "plans" ? <select id={`admin-${f.key}`} name={f.key} multiple defaultValue={Array.isArray(v) ? v as string[] : []} className="min-h-28 w-full rounded-md border bg-background p-2 text-sm">{plans.map(p => <option key={p.id} value={p.id}>{p.name} · {p.status}</option>)}</select> : f.kind === "lines" ? <Textarea id={`admin-${f.key}`} name={f.key} defaultValue={Array.isArray(v) ? v.join("\n") : ""} /> : f.options ? <select id={`admin-${f.key}`} name={f.key} defaultValue={value} className="h-10 w-full rounded-md border bg-background px-3 text-sm">{f.options.map(o => <option key={o}>{o}</option>)}</select> : <Input id={`admin-${f.key}`} name={f.key} type={f.kind === "number" ? "number" : f.kind === "date" ? "datetime-local" : "text"} defaultValue={value} required={!f.nullable} min={f.min} max={f.max} maxLength={f.maxLength} step={f.kind === "number" ? f.step ?? 1 : undefined} />}{f.nullable && <Note>Leave blank for no value / no limit.</Note>}</div>;
  })}</div>;
}
function readFields<T extends object>(form: HTMLFormElement, fields: Field[], initial: T): T {
  const data = new FormData(form);
  const parsed = Object.assign({}, initial) as Record<string, unknown>;
  for (const f of fields) {
    const raw = String(data.get(f.key) ?? "").trim();
    parsed[f.key] = f.kind === "boolean" ? data.has(f.key) : f.kind === "plans" ? data.getAll(f.key).map(String) : f.kind === "lines" ? raw.split("\n").map(s => s.trim()).filter(Boolean) : f.nullable && !raw ? null : f.kind === "number" ? Number(raw) : f.kind === "date" ? new Date(raw).toISOString() : raw;
  }
  return parsed as unknown as T;
}
function Editor<T extends object>({ title, trigger, initial, fields, save, validate, plans }: { title: string; trigger: string; initial: T; fields: Field[]; save: (data: T) => Promise<unknown>; validate?: (data: T) => void; plans?: Plan[] }) {
  const [open, setOpen] = useState(false);
  const [localError, setLocalError] = useState<unknown>(null);
  const mutation = useSave(save, () => setOpen(false));
  return <Dialog open={open} onOpenChange={v => { if (!mutation.isPending) { setOpen(v); mutation.reset(); setLocalError(null); } }}><DialogTrigger asChild><Button variant="outline" size="sm">{trigger}</Button></DialogTrigger><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Changes are validated and authorized on the server. Blank optional fields are saved as null.</DialogDescription></DialogHeader><form className="space-y-5" onSubmit={e => { e.preventDefault(); setLocalError(null); try { const data = readFields(e.currentTarget, fields, initial); validate?.(data); mutation.mutate(data); } catch (error) { setLocalError(error); } }}><fieldset disabled={mutation.isPending}><FormFields fields={fields} initial={initial} {...(plans ? { plans } : {})} /></fieldset>{(localError || mutation.error) ? <Failure error={localError || mutation.error} /> : null}<Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save changes"}</Button></form></DialogContent></Dialog>;
}
const newPlan: PlanInput = { name: "", description: null, intervalUnit: "month", intervalCount: 1, priceCents: 0, currency: "usd", features: [], usageLimitSeconds: null, sessionLimit: null, sessionDurationLimitSeconds: null, status: "draft", displayOrder: 0, isRecommended: false, stripePriceId: null, stripeProductId: null, environment: "sandbox" };
function planInput(p: Plan): PlanInput {
  return { id: p.id, name: p.name, description: p.description, intervalUnit: p.interval_unit as PlanInput["intervalUnit"], intervalCount: p.interval_count, priceCents: p.price_cents, currency: p.currency, features: Array.isArray(p.features) ? p.features.filter((v): v is string => typeof v === "string") : [], usageLimitSeconds: p.usage_limit_seconds, sessionLimit: p.session_limit, sessionDurationLimitSeconds: p.session_duration_limit_seconds, status: p.status as PlanInput["status"], displayOrder: p.display_order, isRecommended: p.is_recommended, stripePriceId: p.stripe_price_id, stripeProductId: p.stripe_product_id, environment: "sandbox" };
}
function Plans({ rows }: { rows: Plan[] }) {
  const save = (data: PlanInput) => api.saveAdminPlan({ data });
  return <><div className="flex flex-wrap items-center justify-between gap-3"><Note>Dynamic plan catalog · {rows.length} plans (maximum 100). All limits are in seconds or counts.</Note><Editor title="Create plan" trigger="Create plan" initial={newPlan} fields={planFields} save={save} /></div><Note>Stripe price IDs are treated as lookup keys by the existing server function. Select the correct environment for every edit; the API does not return a stored plan environment. Changing a linked price may create a Stripe price.</Note><Grid rows={rows} id={r => r.id} columns={[["Plan", r => <><p className="font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.description}</p></>], ["Price", r => `${money(r.price_cents, r.currency)} / ${r.interval_count} ${r.interval_unit}`], ["Status", r => <Badge variant="outline">{r.status}</Badge>], ["Subscribers", r => r.activeSubscribers], ["Recommended", r => r.is_recommended ? "Yes" : "No"], ["Order", r => r.display_order], ["Manage", r => <Editor title={`Edit ${r.name}`} trigger="Edit" initial={planInput(r)} fields={planFields} save={save} />]]} /></>;
}
const newDiscount: DiscountInput = { code: "", active: true, discountType: "percentage", percentage: 10, amountCents: null, currency: null, startsAt: null, expiresAt: null, usageLimit: null, perUserLimit: 1, minimumAmountCents: 0, planIds: [] };
function discountInput(r: Discount): DiscountInput {
  return { id: r.id, code: r.code, active: r.active, discountType: r.discount_type as DiscountInput["discountType"], percentage: r.percentage, amountCents: r.amount_cents, currency: r.currency, startsAt: r.starts_at, expiresAt: r.expires_at, usageLimit: r.usage_limit, perUserLimit: r.per_user_limit, minimumAmountCents: r.minimum_amount_cents, planIds: r.planIds };
}
function validateDiscount(d: DiscountInput) {
  if (d.discountType === "percentage" && d.percentage == null) throw new Error("Enter a percentage for this discount.");
  if (d.discountType === "fixed" && (d.amountCents == null || !d.currency)) throw new Error("Fixed discounts require an amount and currency.");
  if (d.startsAt && d.expiresAt && d.expiresAt <= d.startsAt) throw new Error("Expiry must be after the start time.");
}
function Discounts({ rows, plans }: { rows: Discount[]; plans: Plan[] }) {
  const save = (data: DiscountInput) => api.saveAdminDiscount({ data });
  const [target, setTarget] = useState<Discount | null>(null);
  const [confirmation, setConfirmation] = useState("");
  const remove = useSave((id: string) => api.deleteAdminDiscount({ data: { id } }), () => { setTarget(null); setConfirmation(""); });
  const deactivate = useSave((r: Discount) => save({ ...discountInput(r), active: false }));
  return <><div className="flex items-center justify-between gap-3"><Note>Latest 500 discount codes. Deactivate codes with redemption history rather than deleting them.</Note><Editor title="Create discount" trigger="Create discount" initial={newDiscount} fields={discountFields} save={save} validate={validateDiscount} plans={plans} /></div>{deactivate.isError && <Failure error={deactivate.error} />}{deactivate.isSuccess && <p role="status" className="text-sm">Discount deactivated.</p>}<Grid rows={rows} id={r => r.id} columns={[["Code", r => <span className="font-mono font-medium">{r.code}</span>], ["Status", r => <Badge variant="outline">{r.active ? "Active" : "Inactive"}</Badge>], ["Discount", r => r.discount_type === "percentage" ? `${r.percentage}%` : money(r.amount_cents ?? 0, r.currency ?? "usd")], ["Plans", r => r.planIds.length ? r.planIds.map(id => plans.find(p => p.id === id)?.name || id).join(", ") : "All plans"], ["Redemptions", r => `${r.redemptionCount} / ${r.usage_limit ?? "Unlimited"}`], ["Expires", r => date(r.expires_at)], ["Manage", r => <div className="flex gap-2"><Editor title={`Edit ${r.code}`} trigger="Edit" initial={discountInput(r)} fields={discountFields} save={save} validate={validateDiscount} plans={plans} /><Button size="sm" variant="outline" disabled={!r.active || deactivate.isPending} onClick={() => deactivate.mutate(r)}>Deactivate</Button><Button size="sm" variant="destructive" disabled={r.redemptionCount > 0} onClick={() => { remove.reset(); setConfirmation(""); setTarget(r); }}>Delete</Button></div>]]} /><Dialog open={!!target} onOpenChange={v => { if (!v && !remove.isPending) setTarget(null); }}><DialogContent><DialogHeader><DialogTitle>Delete discount permanently?</DialogTitle><DialogDescription>Type {target?.code} to confirm. The server rejects deletion if any redemption history exists, including records not counted in the list.</DialogDescription></DialogHeader><Input aria-label="Confirm discount code" value={confirmation} onChange={e => setConfirmation(e.target.value)} />{remove.isError && <Failure error={remove.error} />}<Button variant="destructive" disabled={remove.isPending || confirmation !== target?.code} onClick={() => { if (target) remove.mutate(target.id); }}>{remove.isPending ? "Deleting…" : "Delete permanently"}</Button></DialogContent></Dialog></>;
}
function Analytics({ data, subscriptions }: { data: Awaited<ReturnType<typeof api.getAdminAnalytics>>; subscriptions: Subscription[] }) {
  const series: [string, keyof (typeof data.days)[number]][] = [["Registrations", "registrations"], ["Sessions", "sessions"], ["Revenue · raw cents", "revenueCents"], ["Ad impressions", "adImpressions"], ["Ad rewards", "adRewards"]];
  const hasData = data.days.some(d => d.registrations || d.sessions || d.revenueCents || d.adImpressions || d.adRewards);
  return <><Metrics items={[["Estimated MRR by currency", currencies(subscriptionMetrics(subscriptions))], ["Active / trialing subscriptions", data.activeSubscriptions], ["Cancelled subscriptions · snapshot", data.cancelledSubscriptions], ["Reward seconds · 30 days", data.rewardedSeconds]]} /><Note>30 UTC days. Queries are capped; empty days mean no returned activity. MRR uses up to 1,000 current subscriptions, includes trial and sandbox records, and normalizes intervals. True churn requires period-start and cancellation-cohort data; conversion requires linked user cohorts. Neither rate is available from these APIs.</Note><Alert><AlertTitle>Revenue data limitation</AlertTitle><AlertDescription>The analytics API combines currencies and payment environments. The raw-cents series is diagnostic only, not a financial total or single-currency revenue claim. No annual revenue is inferred from this 30-day dataset.</AlertDescription></Alert>{!hasData && <p role="status" className="rounded-lg border p-6 text-muted-foreground">No activity was returned for the last 30 days.</p>}<div className="grid gap-6 lg:grid-cols-2">{series.map(([title, field]) => <Card key={field}><CardHeader><CardTitle className="text-base">{title} · 30 days</CardTitle></CardHeader><CardContent><ChartContainer className="h-64 w-full" config={{ [field]: { label: title, color: "var(--primary)" } }}><LineChart accessibilityLayer data={data.days}><CartesianGrid vertical={false} /><XAxis dataKey="date" tickFormatter={v => String(v).slice(5)} minTickGap={30} /><YAxis allowDecimals={false} width={55} /><ChartTooltip content={<ChartTooltipContent />} /><Line type="monotone" dataKey={field} stroke="var(--primary)" strokeWidth={2} dot={false} /></LineChart></ChartContainer></CardContent></Card>)}</div></>;
}
function Settings({ rows }: { rows: Awaited<ReturnType<typeof api.getAdminSettings>> }) {
  const row = rows.find(r => r.key === "rewarded_ads");
  const raw = row?.value;
  const v = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const initial: RewardInput = { enabled: v["enabled"] === true, provider: typeof v["provider"] === "string" ? v["provider"] : "", extensionSeconds: typeof v["extension_seconds"] === "number" ? v["extension_seconds"] : 300 };
  const mutation = useSave((data: RewardInput) => api.saveRewardedAdSettings({ data }));
  const [localError, setLocalError] = useState<unknown>(null);
  const fields: Field[] = [{ key: "enabled", label: "Enable rewarded ads", kind: "boolean" }, { key: "provider", label: "Provider identifier", maxLength: 60 }, { key: "extensionSeconds", label: "Reward extension (seconds)", kind: "number", min: 60, max: 86400 }];
  return <><Alert><AlertTitle>Verified provider required</AlertTitle><AlertDescription>Connect a real provider and verify its server-side reward webhook before enabling rewards. Saving settings does not verify a provider. The server requires its webhook secret before enabling. No fake ads or simulated rewards are provided here.</AlertDescription></Alert><Card><CardHeader><CardTitle>Rewarded ad settings</CardTitle><Note>Last updated: {date(row?.updated_at ?? null)}</Note></CardHeader><CardContent><form key={row?.updated_at ?? "new"} className="max-w-2xl space-y-5" onSubmit={e => { e.preventDefault(); setLocalError(null); try { mutation.mutate(readFields(e.currentTarget, fields, initial)); } catch (error) { setLocalError(error); } }}><fieldset disabled={mutation.isPending}><FormFields fields={fields} initial={initial} /></fieldset>{localError || mutation.error ? <Failure error={localError || mutation.error} /> : null}{mutation.isSuccess && <p role="status" className="text-sm">Settings saved. Provider verification is still required.</p>}<Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save settings"}</Button></form></CardContent></Card></>;
}
