import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Building2,
  Calendar,
  ClipboardList,
  FlaskConical,
  Info,
  MapPin,
  ShieldAlert,
  StickyNote,
} from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import {
  type Chemical,
  HAZARD_LABELS,
  STATUS_LABELS,
  daysUntil,
  formatQty,
  hazardTone,
  statusTone,
} from "@/lib/chemicals";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/inventory/$id")({
  head: ({ loaderData }: { loaderData?: { name: string } }) => ({
    meta: [
      { title: loaderData?.name ? `${loaderData.name} — ChemSafe` : "Chemical — ChemSafe" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ params }) => {
    const { data, error } = await supabase
      .from("chemicals")
      .select("name")
      .eq("id", params.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw notFound();
    return { name: data.name };
  },
  component: ChemicalDetail,
  notFoundComponent: () => (
    <div className="mx-auto max-w-3xl px-6 py-16 text-center">
      <h1 className="font-display text-2xl font-bold">Chemical not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This chemical may have been removed or archived.
      </p>
      <Button asChild className="mt-6">
        <Link to="/inventory">Back to inventory</Link>
      </Button>
    </div>
  ),
});

function ChemicalDetail() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["chemical", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("chemicals")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Chemical | null;
    },
  });

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const c = data;
  const days = daysUntil(c.expiry_date);
  const supplier = (c.supplier ?? {}) as { name?: string; contact?: string };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <Link
        to="/inventory"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to inventory
      </Link>

      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
              <FlaskConical className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold">{c.name}</h1>
                <Badge variant="outline" className={statusTone(c.status)}>
                  {STATUS_LABELS[c.status]}
                </Badge>
                <Badge variant="outline" className={hazardTone(c.hazard_class)}>
                  {HAZARD_LABELS[c.hazard_class]}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                CAS <span className="font-mono">{c.cas_number || "—"}</span>
                {c.location ? ` • ${c.location}` : ""}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={FlaskConical} label="Quantity on hand" value={formatQty(Number(c.quantity), c.unit)} />
          <Stat
            icon={ShieldAlert}
            label="Min stock"
            value={c.min_stock > 0 ? formatQty(Number(c.min_stock), c.unit) : "Not set"}
          />
          <Stat
            icon={Calendar}
            label="Expires"
            value={c.expiry_date ? new Date(c.expiry_date).toLocaleDateString() : "—"}
            hint={
              days === null
                ? undefined
                : days < 0
                  ? `${-days} days ago`
                  : `${days} days remaining`
            }
            hintTone={
              days !== null && days < 0
                ? "critical"
                : days !== null && days <= 30
                  ? "hazard"
                  : "muted"
            }
          />
          <Stat icon={MapPin} label="Location" value={c.location ?? "Unassigned"} />
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="hazards">Hazards & GHS</TabsTrigger>
          <TabsTrigger value="supplier">Supplier</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Identification" icon={Info}>
              <Field label="Name" value={c.name} />
              <Field label="CAS number" value={c.cas_number || "—"} mono />
              <Field label="Hazard class" value={HAZARD_LABELS[c.hazard_class]} />
              <Field label="Status" value={STATUS_LABELS[c.status]} />
            </Panel>
            <Panel title="Storage & stock" icon={MapPin}>
              <Field label="Location" value={c.location ?? "—"} />
              <Field label="Quantity" value={formatQty(Number(c.quantity), c.unit)} />
              <Field
                label="Minimum stock"
                value={c.min_stock > 0 ? formatQty(Number(c.min_stock), c.unit) : "Not set"}
              />
              <Field
                label="Last updated"
                value={new Date(c.updated_at).toLocaleString()}
              />
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="hazards">
          <Panel title="GHS classification" icon={ShieldAlert}>
            {c.ghs_category.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No GHS hazard statements assigned to this reagent.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {c.ghs_category.map((code) => (
                  <Badge
                    key={code}
                    variant="outline"
                    className="border-hazard/40 bg-hazard-soft font-mono text-hazard-foreground"
                  >
                    {code}
                  </Badge>
                ))}
              </div>
            )}
            <div className="mt-4 rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              Always consult the manufacturer's Safety Data Sheet (SDS) before handling this reagent.
              Use appropriate PPE (gloves, goggles, lab coat) and work under a fume hood when required.
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="supplier">
          <Panel title="Supplier" icon={Building2}>
            <Field label="Supplier" value={supplier.name || "—"} />
            <Field label="Contact" value={supplier.contact || "—"} />
          </Panel>
        </TabsContent>

        <TabsContent value="notes">
          <Panel title="Notes" icon={StickyNote}>
            {c.notes ? (
              <p className="whitespace-pre-wrap text-sm text-foreground">{c.notes}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No notes recorded.</p>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      <div className="rounded-2xl border border-dashed border-border bg-surface-muted p-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <ClipboardList className="h-4 w-4" /> Audit log
        </div>
        <p className="mt-1">
          Full change history, scan events and OCR-extraction records ship with the next phase.
        </p>
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  hintTone = "muted",
}: {
  icon: typeof FlaskConical;
  label: string;
  value: string;
  hint?: string;
  hintTone?: "muted" | "hazard" | "critical";
}) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-1.5 font-display text-lg font-semibold">{value}</div>
      {hint && (
        <div
          className={`mt-0.5 text-xs ${
            hintTone === "critical"
              ? "text-critical"
              : hintTone === "hazard"
                ? "text-hazard-foreground"
                : "text-muted-foreground"
          }`}
        >
          {hint}
        </div>
      )}
    </div>
  );
}

function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Info;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
      <div className="mb-3 flex items-center gap-2 font-display text-sm font-semibold">
        <Icon className="h-4 w-4 text-primary" /> {title}
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 border-b border-border/60 py-1.5 last:border-b-0">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-sm text-foreground ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}
