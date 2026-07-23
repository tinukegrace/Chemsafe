import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Boxes, Download, FileText, Printer, ShieldAlert, CalendarClock, PackageX, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { type Chemical, HAZARD_LABELS, STATUS_LABELS, daysUntil } from "@/lib/chemicals";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: ReportsPage,
});

type ReportKey = "inventory" | "hazard" | "expiry" | "low_stock";

const REPORTS: { key: ReportKey; title: string; desc: string; icon: typeof Boxes; tone: string }[] = [
  { key: "inventory", title: "Inventory summary", desc: "Every reagent with location, quantity and status.", icon: Boxes, tone: "from-primary to-teal" },
  { key: "hazard", title: "Hazard & compliance", desc: "Grouped by hazard class with GHS codes.", icon: ShieldAlert, tone: "from-critical to-hazard" },
  { key: "expiry", title: "Expiry forecast", desc: "Chemicals expiring within the next 90 days.", icon: CalendarClock, tone: "from-hazard to-primary" },
  { key: "low_stock", title: "Low-stock reorder", desc: "Reagents at or below minimum stock levels.", icon: PackageX, tone: "from-teal to-primary" },
];

function csvEscape(v: unknown) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function download(name: string, rows: (string | number | null)[][]) {
  const csv = rows.map((r) => r.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

function ReportsPage() {
  const [active, setActive] = useState<ReportKey>("inventory");
  const { data, isLoading } = useQuery({
    queryKey: ["chemicals"],
    queryFn: async () => {
      const { data, error } = await supabase.from("chemicals").select("*").order("name");
      if (error) throw error;
      return (data ?? []) as Chemical[];
    },
  });

  const chems = data ?? [];

  const rows = useMemo(() => {
    if (active === "hazard") return chems.slice().sort((a, b) => a.hazard_class.localeCompare(b.hazard_class));
    if (active === "expiry") return chems.filter((c) => { const d = daysUntil(c.expiry_date); return d !== null && d <= 90; })
      .sort((a, b) => (daysUntil(a.expiry_date) ?? 0) - (daysUntil(b.expiry_date) ?? 0));
    if (active === "low_stock") return chems.filter((c) => c.min_stock > 0 && c.quantity <= c.min_stock);
    return chems;
  }, [active, chems]);

  const exportCsv = () => {
    const header = ["Name", "CAS", "Hazard", "Status", "Location", "Quantity", "Unit", "Min stock", "Expiry"];
    const body = rows.map((c) => [c.name, c.cas_number ?? "", HAZARD_LABELS[c.hazard_class], STATUS_LABELS[c.status], c.location ?? "", c.quantity, c.unit, c.min_stock, c.expiry_date ?? ""]);
    download(`chemsafe-${active}-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...body]);
    toast.success("CSV exported");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4 print:hidden">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Reporting suite
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Reports</h1>
            <p className="text-sm text-muted-foreground">Preset templates with CSV export and print-to-PDF.</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" />Print / PDF</Button>
          <Button onClick={exportCsv}><Download className="mr-2 h-4 w-4" />Export CSV</Button>
        </div>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
        {REPORTS.map((r) => {
          const Icon = r.icon;
          const isActive = active === r.key;
          return (
            <button key={r.key} onClick={() => setActive(r.key)}
              className={cn(
                "group overflow-hidden rounded-2xl border bg-surface text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-elevated",
                isActive ? "border-primary ring-2 ring-primary/30" : "border-border",
              )}>
              <div className={cn("bg-gradient-to-br p-4 text-white", r.tone)}>
                <Icon className="h-5 w-5" />
                <div className="mt-2 font-display text-base font-semibold">{r.title}</div>
              </div>
              <div className="p-3 text-xs text-muted-foreground">{r.desc}</div>
            </button>
          );
        })}
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-surface shadow-soft">
        <div className="flex items-center justify-between border-b border-border px-5 py-3 print:hidden">
          <h2 className="font-display text-sm font-semibold uppercase tracking-wide">
            {REPORTS.find((r) => r.key === active)?.title}
          </h2>
          <Badge variant="secondary">{rows.length} row{rows.length === 1 ? "" : "s"}</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 text-left">Name</th>
                <th className="px-4 py-2.5 text-left">CAS</th>
                <th className="px-4 py-2.5 text-left">Hazard</th>
                <th className="px-4 py-2.5 text-left">Status</th>
                <th className="px-4 py-2.5 text-left">Location</th>
                <th className="px-4 py-2.5 text-right">Qty</th>
                <th className="px-4 py-2.5 text-left">Expiry</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-t border-border"><td colSpan={7} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td></tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">No data for this report.</td></tr>
              ) : rows.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td className="px-4 py-2.5 font-medium">{c.name}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{c.cas_number ?? "—"}</td>
                  <td className="px-4 py-2.5">{HAZARD_LABELS[c.hazard_class]}</td>
                  <td className="px-4 py-2.5">{STATUS_LABELS[c.status]}</td>
                  <td className="px-4 py-2.5">{c.location ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right">{c.quantity} {c.unit}</td>
                  <td className="px-4 py-2.5">{c.expiry_date ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
