import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Camera, CameraOff, Flashlight, QrCode, RefreshCcw, ScanLine, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/scan")({
  head: () => ({ meta: [{ title: "Barcode scan — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: ScanPage,
});

type Decoded = { code: string; format: string; name: string; cas: string };

const SAMPLES: Decoded[] = [
  { code: "8410435120017", format: "EAN-13", name: "Acetone", cas: "67-64-1" },
  { code: "8410435120024", format: "EAN-13", name: "Ethanol (absolute)", cas: "64-17-5" },
  { code: "8410435120031", format: "EAN-13", name: "Sodium hydroxide", cas: "1310-73-2" },
  { code: "8410435120048", format: "EAN-13", name: "Sulfuric acid", cas: "7664-93-9" },
];

function ScanPage() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [torch, setTorch] = useState(false);
  const [result, setResult] = useState<Decoded | null>(null);
  const [scanning, setScanning] = useState(false);

  const start = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = s;
      if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play(); }
      setActive(true);
    } catch (e) {
      toast.error("Camera unavailable", { description: "Grant camera access or use a device with a rear camera." });
    }
  };

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false); setTorch(false);
  };

  useEffect(() => () => stop(), []);

  const simulateDecode = () => {
    setScanning(true); setResult(null);
    setTimeout(() => {
      setResult(SAMPLES[Math.floor(Math.random() * SAMPLES.length)]);
      setScanning(false);
      toast.success("Barcode decoded");
    }, 1400);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Vision seam ready
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Barcode scanning</h1>
            <p className="text-sm text-muted-foreground">Preview uses your device camera. Decoding is stubbed via a swappable service seam.</p>
          </div>
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Viewport */}
        <div className="relative overflow-hidden rounded-3xl border border-border bg-black shadow-elevated aspect-[4/3]">
          <video ref={videoRef} className={cn("h-full w-full object-cover", !active && "hidden")} muted playsInline />
          {!active && (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-slate-900 to-slate-800 text-slate-100">
              <div className="text-center">
                <CameraOff className="mx-auto h-10 w-10 opacity-70" />
                <p className="mt-3 text-sm opacity-80">Camera is off</p>
                <Button onClick={start} className="mt-4"><Camera className="mr-2 h-4 w-4" />Start camera</Button>
              </div>
            </div>
          )}

          {active && (
            <>
              {/* Reticle */}
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="relative h-56 w-80 rounded-xl border-2 border-white/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
                  <span className="absolute -left-1 -top-1 h-5 w-5 rounded-tl-lg border-l-4 border-t-4 border-primary" />
                  <span className="absolute -right-1 -top-1 h-5 w-5 rounded-tr-lg border-r-4 border-t-4 border-primary" />
                  <span className="absolute -bottom-1 -left-1 h-5 w-5 rounded-bl-lg border-b-4 border-l-4 border-primary" />
                  <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-br-lg border-b-4 border-r-4 border-primary" />
                  {scanning && (
                    <motion.div
                      className="absolute left-2 right-2 h-0.5 rounded-full bg-primary shadow-[0_0_16px_2px_hsl(var(--primary))]"
                      initial={{ top: 8 }} animate={{ top: [8, 208, 8] }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                    />
                  )}
                </div>
              </div>
              {/* Controls */}
              <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-2 py-1.5 backdrop-blur">
                <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={() => setTorch((t) => !t)}>
                  <Flashlight className={cn("h-4 w-4", torch && "text-amber-300")} /> <span className="ml-1">Torch</span>
                </Button>
                <Button size="sm" className="rounded-full" onClick={simulateDecode} disabled={scanning}>
                  <ScanLine className="mr-1 h-4 w-4" /> {scanning ? "Scanning…" : "Decode"}
                </Button>
                <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={stop}>
                  <CameraOff className="h-4 w-4" /> <span className="ml-1">Stop</span>
                </Button>
              </div>
            </>
          )}
        </div>

        {/* Result panel */}
        <aside className="rounded-3xl border border-border bg-surface p-6 shadow-elevated">
          <h2 className="font-display text-lg font-semibold">Detected reagent</h2>
          <p className="text-xs text-muted-foreground">The service seam accepts EAN/UPC and CAS payloads.</p>

          {!result && !scanning && (
            <div className="mt-6 rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Point the reticle at a barcode and tap <span className="font-semibold text-foreground">Decode</span>.
            </div>
          )}
          {scanning && (
            <div className="mt-6 space-y-3">
              <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
              <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
            </div>
          )}
          {result && (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl bg-primary-soft p-4">
                <div className="flex items-center gap-2 text-xs text-primary">
                  <Badge variant="secondary" className="bg-white text-primary">{result.format}</Badge>
                  <span className="font-mono">{result.code}</span>
                </div>
                <div className="mt-2 font-display text-xl font-bold">{result.name}</div>
                <div className="text-xs text-muted-foreground">CAS {result.cas}</div>
              </div>
              <div className="flex gap-2">
                <Button asChild className="flex-1"><Link to="/register">Add to inventory</Link></Button>
                <Button variant="outline" onClick={simulateDecode}><RefreshCcw className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
