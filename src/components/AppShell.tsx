import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  FileText,
  History,
  Settings,
  LogOut,
  Radio,
  PackageOpen,
  CreditCard,
  CircleDollarSign,
  UserRound,
  CircleHelp,
  Users,
  ChartNoAxesCombined,
  BadgePercent,
  Megaphone,
  ShieldCheck,
  Layers3,
} from "lucide-react";
import { getIsReleaseAdmin } from "@/lib/releases.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/history", label: "Meetings", icon: History },
  { to: "/documents", label: "Documents", icon: FileText },
  { to: "/new-session", label: "Try Demo", icon: Radio, search: { demo: true } },
  { to: "/pricing", label: "Pricing", icon: CircleDollarSign },
  { to: "/billing", label: "Billing", icon: CreditCard },
  { to: "/account", label: "Account", icon: UserRound },
  { to: "/help", label: "Help", icon: CircleHelp },
] as const;

const ADMIN_NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/sessions", label: "Sessions", icon: History },
  { to: "/admin/subscriptions", label: "Subscriptions", icon: Layers3 },
  { to: "/admin/plans", label: "Plans", icon: CircleDollarSign },
  { to: "/admin/discounts", label: "Discount Codes", icon: BadgePercent },
  { to: "/admin/ads", label: "Ads", icon: Megaphone },
  { to: "/admin/analytics", label: "Analytics", icon: ChartNoAxesCombined },
  { to: "/admin/settings", label: "Settings", icon: Settings },
  { to: "/admin/desktop-releases", label: "Desktop releases", icon: PackageOpen },
] as const;

export function AppShell({ children, title }: { children: ReactNode; title?: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: admin } = useQuery({
    queryKey: ["is-release-admin"],
    queryFn: () => getIsReleaseAdmin({ data: undefined }),
    staleTime: 5 * 60 * 1000,
  });

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-4 py-6 md:flex">
        <Link to="/dashboard" className="mb-8 px-2 font-sans text-base font-semibold">
          Interview<span className="text-primary">Copilot</span>
        </Link>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              {...("search" in item ? { search: item.search } : {})}
              activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent",
              )}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          ))}
          {admin?.isAdmin ? (
            <div className="mt-5 border-t border-sidebar-border pt-4">
              <p className="mb-2 flex items-center gap-2 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                <ShieldCheck className="size-3" /> Super Admin
              </p>
              {ADMIN_NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  activeOptions={{ exact: item.to === "/admin" }}
                  activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
                >
                  <item.icon className="size-4" />
                  {item.label}
                </Link>
              ))}
            </div>
          ) : null}
        </nav>
        <Button asChild size="sm" className="mb-3 mt-4">
          <Link to="/new-session" search={{ demo: false }}>
            <Radio className="size-4" /> Start copilot
          </Link>
        </Button>
        <button
          onClick={signOut}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <LogOut className="size-4" /> Sign out
        </button>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border px-4 py-4 md:hidden">
          <Link to="/dashboard" className="shrink-0 font-sans text-sm font-semibold">
            Interview<span className="text-primary">Copilot</span>
          </Link>
          <nav className="flex gap-1 overflow-x-auto">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                {...("search" in item ? { search: item.search } : {})}
                aria-label={item.label}
                className="rounded-md p-2 text-muted-foreground"
              >
                <item.icon className="size-4" />
              </Link>
            ))}
          </nav>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {title ? <h1 className="mb-6 text-2xl font-semibold">{title}</h1> : null}
          {children}
        </main>
      </div>
    </div>
  );
}
