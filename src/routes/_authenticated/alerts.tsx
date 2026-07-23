import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AlertTriangle, Archive, CalendarClock, Check, Filter, PackageX, Search, Siren, Sparkles } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { type Chemical, daysUntil } from "@/lib/chemicals";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/alerts")({
  head: () => ({ meta: [{ title: "Alerts — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: AlertsPage,
});

type Alert = {
  id: string; kind: "expiry" | "low_stock" | "hazard"; severity: "Critical" | "High" | "Medium";
  title: string; message: string; chemicalId: string; at: string;
};

function buildAlerts(chemicals: Chemical[]): Alert[] {
  const alerts: Alert[] = [];
  for (const c of chemicals) {
    const du = daysUntil(c.expiry_date);
    if (du !== null && du < 0) alerts.push({ id: `${c.id}-exp`, kind: "expiry", severity: "Critical", title: `${c.name} has expired`, message: `Expired ${Math.abs(du)} day${Math.abs(du) === 1 ? "" : "s"} ago`, chemicalId: c.id, at: c.expiry_date! });
    else if (du !== null && du <= 30) alerts.push({ id: `${c.id}-near`, kind: "expiry", severity: du <= 7 ? "High" : "Medium", title: `${c.name} nearing expiry`, message: `Expires in ${du} day${du === 1 ? "" : "s"}`, chemicalId: c.id, at: c.expiry_date! });
    if (c.min_stock > 0 && c.quantity <= c.min_stock) alerts.push({ id: `${c.id}-low`, kind: "low_stock", severity: c.quantity === 0 ? "Critical" : "High", title: `${c.name} low stock`, message: `${c.quantity} ${c.unit} on hand · minimum ${c.min_stock} ${c.unit}`, chemicalId: c.id, at: c.updated_at });
    if (["toxic", "reactive"].includes(c.hazard_class)) alerts.push({ id: `${c.id}-haz`, kind: "hazard", severity: "High", title: `${c.name} requires strict controls`, message: `Hazard class: ${c.hazard_class}`, chemicalId: c.id, at: c.updated_at });
  }
  return alerts.sort((a, b) => (a.severity === "Critical" ? -1 : b.severity === "Critical" ? 1 : 0));
}

function AlertsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["chemicals"],
    queryFn: async () => {
      const { data, error } = await supabase.from("chemicals").select("*");
      if (error) throw error;
      return (data ?? []) as Chemical[];
    },
  });

  const alerts = useMemo(() => buildAlerts(data ?? []), [data]);
  const [tab, setTab] = useState<"all" | "expiry" | "low_stock" | "hazard">("all");
  const [query, setQuery] = useState("");
  const [resolved, setResolved] = useState<Set<string>>(new Set());
  const [archived, setArchived] = useState<Set<string>>(new Set());

  const visible = alerts.filter((a) => {
    if (archived.has(a.id)) return false;
    if (tab !== "all" && a.kind !== tab) return false;
    if (query && !`${a.title} ${a.message}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const counts = {
    all: alerts.filter((a) => !archived.has(a.id)).length,
    expiry: alerts.filter((a) => a.kind === "expiry" && !archived.has(a.id)).length,
    low_stock: alerts.filter((a) => a.kind === "low_stock" && !archived.has(a.id)).length,
    hazard: alerts.filter((a) => a.kind === "hazard" && !archived.has(a.id)).length,
  };

  const iconFor = (a: Alert) => a.kind === "expiry" ? CalendarClock : a.kind === "low_stock" ? PackageX : AlertTriangle;
  const toneFor = (a: Alert) => a.severity === "Critical" ? "text-critical bg-critical-soft border-critical/30"
    : a.severity === "High" ? "text-hazard-foreground bg-hazard-soft border-hazard/30"
    : "text-primary bg-primary-soft border-primary/20";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-hazard to-critical text-white shadow-soft">
            <Siren className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-hazard-soft px-2.5 py-0.5 text-[11px] font-semibold text-hazard-foreground">
              <Sparkles className="h-3 w-3" /> Realtime inbox
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Alert centre</h1>
            <p className="text-sm text-muted-foreground">Unified inbox of expiry, low-stock and hazard alerts.</p>
          </div>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="all">All <Badge variant="secondary" className="ml-2">{counts.all}</Badge></TabsTrigger>
            <TabsTrigger value="expiry">Expiry <Badge variant="secondary" className="ml-2">{counts.expiry}</Badge></TabsTrigger>
            <TabsTrigger value="low_stock">Low stock <Badge variant="secondary" className="ml-2">{counts.low_stock}</Badge></TabsTrigger>
            <TabsTrigger value="hazard">Hazard <Badge variant="secondary" className="ml-2">{counts.hazard}</Badge></TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative ml-auto min-w-[240px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search alerts…" className="pl-9" />
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {isLoading ? (
          <>{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}</>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success"><Check className="h-6 w-6" /></div>
            <p className="font-semibold">You're all clear</p>
            <p className="text-sm text-muted-foreground">No {tab === "all" ? "" : tab.replace("_", " ")} alerts right now.</p>
          </div>
        ) : (
          visible.map((a) => {
            const Icon = iconFor(a);
            const isResolved = resolved.has(a.id);
            return (
              <div key={a.id} className={cn(
                "flex flex-wrap items-center gap-4 rounded-2xl border bg-surface px-4 py-3 shadow-soft transition",
                isResolved && "opacity-60",
              )}>
                <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl border", toneFor(a))}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold">{a.title}</span>
                    <Badge variant="outline" className={cn("rounded-full text-[10px]", toneFor(a))}>{a.severity}</Badge>
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{a.message}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/inventory/$id" params={{ id: a.chemicalId }}>View</Link>
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setResolved((s) => { const n = new Set(s); n.has(a.id) ? n.delete(a.id) : n.add(a.id); return n; })}>
                    <Check className="mr-1 h-3.5 w-3.5" /> {isResolved ? "Reopen" : "Resolve"}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setArchived((s) => new Set(s).add(a.id))} aria-label="Archive">
                    <Archive className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
