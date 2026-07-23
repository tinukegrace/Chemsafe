import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileScan, Loader2, Sparkles, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/ocr")({
  head: () => ({ meta: [{ title: "OCR upload — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: OcrPage,
});

type Extracted = { name: string; cas: string; hazard: string; ghs: string[]; supplier: string; lot: string };

const SAMPLE: Extracted = {
  name: "Isopropyl alcohol", cas: "67-63-0", hazard: "Flammable",
  ghs: ["H225", "H319", "H336"], supplier: "Merck", lot: "LOT-2025-04",
};

function OcrPage() {
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Extracted | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const cancel = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setBusy(false); setProgress(0);
  };

  const handleFile = (file: File) => {
    if (!file.type.startsWith("image/")) { toast.error("Please upload an image file"); return; }
    const url = URL.createObjectURL(file);
    setPreview(url); setFileName(file.name); setResult(null);
    // Simulate OCR pipeline
    setBusy(true); setProgress(4);
    timer.current = setInterval(() => {
      setProgress((p) => {
        const nxt = p + Math.random() * 12;
        if (nxt >= 100) {
          if (timer.current) clearInterval(timer.current);
          timer.current = null;
          setBusy(false); setResult(SAMPLE);
          toast.success("Label extracted");
          return 100;
        }
        return nxt;
      });
    }, 220);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <FileScan className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Extraction seam ready
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">OCR label upload</h1>
            <p className="text-sm text-muted-foreground">Drop a label. We structure the fields — you review and save.</p>
          </div>
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Uploader / preview */}
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-elevated">
          {!preview ? (
            <label
              onDragOver={(e) => e.preventDefault()} onDrop={onDrop}
              className="flex min-h-[280px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-background p-8 text-center transition hover:border-primary hover:bg-primary-soft/40"
            >
              <UploadCloud className="h-10 w-10 text-primary" />
              <div>
                <p className="font-semibold">Drop a label image here</p>
                <p className="text-xs text-muted-foreground">or click to browse (JPG, PNG, HEIC)</p>
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
            </label>
          ) : (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-black">
                <img src={preview} alt={fileName} className="max-h-96 w-full object-contain" />
                <button
                  onClick={() => { cancel(); setPreview(null); setResult(null); }}
                  className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="secondary" className="rounded-full">{fileName}</Badge>
                {busy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
              </div>
              {(busy || progress > 0) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Extracting fields…</span>
                    <span className="font-mono">{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} />
                  {busy && <Button variant="ghost" size="sm" onClick={cancel}>Cancel</Button>}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Result form */}
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-elevated">
          <h2 className="font-display text-lg font-semibold">Extracted fields</h2>
          <p className="text-xs text-muted-foreground">Review, edit, then save to inventory.</p>

          <AnimatePresence mode="wait">
            {!result ? (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="mt-6 grid gap-3">
                {["Name", "CAS", "Hazard", "Supplier", "Lot"].map((l) => (
                  <div key={l} className="grid gap-1.5">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">{l}</Label>
                    <div className="h-9 animate-pulse rounded-md bg-muted/60" />
                  </div>
                ))}
              </motion.div>
            ) : (
              <motion.div key="filled" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="mt-6 grid gap-4">
                <FieldR label="Chemical name" defaultValue={result.name} />
                <FieldR label="CAS number" defaultValue={result.cas} />
                <FieldR label="Hazard" defaultValue={result.hazard} />
                <div className="grid gap-1.5">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">GHS codes</Label>
                  <div className="flex flex-wrap gap-2">
                    {result.ghs.map((g) => <Badge key={g} className="rounded-full bg-primary-soft text-primary hover:bg-primary-soft">{g}</Badge>)}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FieldR label="Supplier" defaultValue={result.supplier} />
                  <FieldR label="Lot" defaultValue={result.lot} />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">Notes</Label>
                  <Textarea rows={3} placeholder="Add handling instructions…" />
                </div>
                <div className="flex justify-end gap-2 border-t border-border pt-4">
                  <Button variant="outline" onClick={() => setResult(null)}>Clear</Button>
                  <Button asChild><Link to="/register">Save as chemical</Link></Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function FieldR({ label, defaultValue }: { label: string; defaultValue: string }) {
  return (
    <div className={cn("grid gap-1.5")}>
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      <Input defaultValue={defaultValue} />
    </div>
  );
}
