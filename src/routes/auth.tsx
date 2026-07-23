import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  Mail,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

type Mode = "signin" | "signup" | "forgot";

const searchSchema = z.object({
  mode: z.enum(["signin", "signup", "forgot"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Sign in — ChemSafe" },
      { name: "description", content: "Sign in to your ChemSafe workspace or create a new laboratory account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(6, "Password is required"),
  remember: z.boolean().optional(),
});

const signUpSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(80),
  email: z.string().trim().email("Enter a valid email"),
  department: z.string().trim().max(80).optional(),
  password: z.string().min(8, "At least 8 characters"),
  role: z.enum(["administrator", "lab_staff"]),
});

const forgotSchema = z.object({ email: z.string().trim().email("Enter a valid email") });

function GoogleButton({ label }: { label: string }) {
  const [loading, setLoading] = useState(false);
  const onClick = async () => {
    setLoading(true);
    const res = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (res.error) {
      setLoading(false);
      toast.error("Google sign-in failed", { description: res.error.message });
      return;
    }
    if (res.redirected) return;
    // Session set — go to app
    window.location.href = "/dashboard";
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-semibold text-foreground shadow-soft transition-colors hover:bg-accent disabled:opacity-60"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.1a6.98 6.98 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.46 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
        </svg>
      )}
      {label}
    </button>
  );
}

function Field({
  label,
  error,
  children,
  hint,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-critical">{error}</span>}
    </label>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const { invalid, className = "", ...rest } = props;
  return (
    <input
      {...rest}
      className={
        "block w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 shadow-soft focus:outline-none focus:ring-2 focus:ring-primary/40 transition " +
        (invalid ? "border-critical" : "border-input") +
        " " +
        className
      }
    />
  );
}

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [show, setShow] = useState(false);
  const { invalid, className = "", ...rest } = props;
  return (
    <div className="relative">
      <input
        {...rest}
        type={show ? "text" : "password"}
        className={
          "block w-full rounded-lg border bg-surface px-3.5 py-2.5 pr-10 text-sm text-foreground placeholder:text-muted-foreground/70 shadow-soft focus:outline-none focus:ring-2 focus:ring-primary/40 transition " +
          (invalid ? "border-critical" : "border-input") +
          " " +
          className
        }
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>(search.mode ?? "signin");

  // If already signed in, bounce to dashboard
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true }).catch(() => {});
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      {/* Split layout */}
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Left: brand panel */}
        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-primary to-teal p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-grid-soft opacity-10" />
          <div className="relative">
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-foreground/15 backdrop-blur">
                <FlaskConical className="h-6 w-6" strokeWidth={2.5} />
              </div>
              <span className="font-display text-xl font-bold">ChemSafe</span>
            </Link>
          </div>
          <div className="relative space-y-6">
            <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
              Precision inventory. <br /> Uncompromising safety.
            </h1>
            <p className="max-w-md text-sm text-primary-foreground/90 sm:text-base">
              Join laboratory teams using ChemSafe to eliminate blind spots in chemical
              tracking, hazard monitoring and compliance reporting.
            </p>
            <ul className="space-y-2.5 text-sm">
              {[
                "Real-time expiry & stock alerts",
                "Automatic GHS hazard classification",
                "OCR + barcode label capture",
                "Full audit trail for inspections",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-primary-foreground" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative text-xs text-primary-foreground/70">
            © {new Date().getFullYear()} ChemSafe. All rights reserved.
          </div>
        </aside>

        {/* Right: form */}
        <main className="flex flex-col px-4 py-8 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between">
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> Back to home
            </Link>
            <div className="lg:hidden">
              <Link to="/" className="inline-flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <FlaskConical className="h-4 w-4" />
                </div>
                <span className="font-display text-base font-bold">ChemSafe</span>
              </Link>
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              {mode === "signin" && <SignIn onSwitch={setMode} />}
              {mode === "signup" && <SignUp onSwitch={setMode} />}
              {mode === "forgot" && <Forgot onSwitch={setMode} />}
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}

function SignIn({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const [values, setValues] = useState({ email: "", password: "", remember: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signInSchema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[i.path[0] as string] = i.message));
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setLoading(false);
    if (error) {
      toast.error("Sign-in failed", { description: error.message });
      return;
    }
    toast.success("Welcome back to ChemSafe");
    navigate({ to: "/dashboard", replace: true }).catch(() => {});
  };

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">Sign in</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Welcome back. Enter your credentials to access your workspace.
      </p>

      <div className="mt-6 space-y-3">
        <GoogleButton label="Continue with Google" />
        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
          <div className="relative flex justify-center"><span className="bg-background px-3 text-xs uppercase tracking-wider text-muted-foreground">or with email</span></div>
        </div>
      </div>

      <form className="mt-4 space-y-4" onSubmit={onSubmit} noValidate>
        <Field label="Work email" error={errors.email}>
          <Input
            type="email"
            autoComplete="email"
            placeholder="you@lab.org"
            value={values.email}
            invalid={!!errors.email}
            onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
          />
        </Field>
        <Field label="Password" error={errors.password}>
          <PasswordInput
            autoComplete="current-password"
            placeholder="Enter your password"
            value={values.password}
            invalid={!!errors.password}
            onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
          />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="inline-flex items-center gap-2 text-muted-foreground">
            <input
              type="checkbox"
              checked={values.remember}
              onChange={(e) => setValues((v) => ({ ...v, remember: e.target.checked }))}
              className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
            />
            Remember me
          </label>
          <button type="button" onClick={() => onSwitch("forgot")} className="font-medium text-primary hover:underline">
            Forgot password?
          </button>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign in <ArrowRight className="h-4 w-4" /></>}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don't have an account?{" "}
        <button onClick={() => onSwitch("signup")} className="font-semibold text-primary hover:underline">
          Create one
        </button>
      </p>
    </div>
  );
}

function SignUp({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const [values, setValues] = useState({
    full_name: "",
    email: "",
    department: "",
    password: "",
    role: "lab_staff" as "lab_staff" | "administrator",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signUpSchema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[i.path[0] as string] = i.message));
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: parsed.data.full_name,
          department: parsed.data.department,
          role: parsed.data.role,
        },
      },
    });
    setLoading(false);
    if (error) {
      toast.error("Sign-up failed", { description: error.message });
      return;
    }
    if (data.session) {
      toast.success("Welcome to ChemSafe");
      navigate({ to: "/dashboard", replace: true }).catch(() => {});
    } else {
      toast.success("Account created — check your inbox to verify.");
      onSwitch("signin");
    }
  };

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">Create your account</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Start managing your laboratory in under two minutes.
      </p>

      <div className="mt-6 space-y-3">
        <GoogleButton label="Sign up with Google" />
        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
          <div className="relative flex justify-center"><span className="bg-background px-3 text-xs uppercase tracking-wider text-muted-foreground">or with email</span></div>
        </div>
      </div>

      <form className="mt-4 space-y-4" onSubmit={onSubmit} noValidate>
        <Field label="Full name" error={errors.full_name}>
          <Input
            placeholder="Ada Lovelace"
            autoComplete="name"
            value={values.full_name}
            invalid={!!errors.full_name}
            onChange={(e) => setValues((v) => ({ ...v, full_name: e.target.value }))}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Work email" error={errors.email}>
            <Input
              type="email"
              autoComplete="email"
              placeholder="you@lab.org"
              value={values.email}
              invalid={!!errors.email}
              onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
            />
          </Field>
          <Field label="Department" error={errors.department} hint="Optional">
            <Input
              placeholder="Organic Chemistry"
              value={values.department}
              onChange={(e) => setValues((v) => ({ ...v, department: e.target.value }))}
            />
          </Field>
        </div>
        <Field label="Password" error={errors.password} hint="Minimum 8 characters.">
          <PasswordInput
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={values.password}
            invalid={!!errors.password}
            onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
          />
        </Field>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-foreground">Choose your role</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { v: "lab_staff", label: "Laboratory staff", desc: "Register, scan and monitor reagents.", icon: Users },
              { v: "administrator", label: "Administrator", desc: "Manage users, roles and system-wide settings.", icon: UserCog },
            ].map((r) => {
              const active = values.role === r.v;
              return (
                <button
                  type="button"
                  key={r.v}
                  onClick={() => setValues((v) => ({ ...v, role: r.v as "lab_staff" | "administrator" }))}
                  className={
                    "flex items-start gap-3 rounded-xl border p-3 text-left transition " +
                    (active
                      ? "border-primary bg-primary-soft ring-2 ring-primary/20"
                      : "border-border bg-surface hover:border-primary/40")
                  }
                >
                  <div className={"mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " + (active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground")}>
                    <r.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground">{r.label}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{r.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Create account <ArrowRight className="h-4 w-4" /></>}
        </button>
        <p className="text-center text-xs text-muted-foreground">
          By creating an account you agree to our{" "}
          <a href="#" className="underline hover:text-foreground">Terms</a> and{" "}
          <a href="#" className="underline hover:text-foreground">Privacy Policy</a>.
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <button onClick={() => onSwitch("signin")} className="font-semibold text-primary hover:underline">
          Sign in
        </button>
      </p>
    </div>
  );
}

function Forgot({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = forgotSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError(undefined);
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    });
    setLoading(false);
    if (error) {
      toast.error("Couldn't send reset email", { description: error.message });
      return;
    }
    setSent(true);
    toast.success("Reset link sent");
  };

  return (
    <div>
      <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
        <ShieldCheck className="h-3.5 w-3.5" /> Account recovery
      </div>
      <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">Reset your password</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        We'll email you a secure link to set a new password.
      </p>

      {sent ? (
        <div className="mt-6 rounded-xl border border-success-soft bg-success-soft p-4">
          <div className="flex items-center gap-2 text-success">
            <Mail className="h-4 w-4" />
            <span className="text-sm font-semibold">Check your inbox</span>
          </div>
          <p className="mt-1 text-xs text-foreground/80">
            If an account exists for <span className="font-medium">{email}</span>, you'll receive a reset link shortly.
          </p>
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
          <Field label="Email address" error={error}>
            <Input
              type="email"
              autoComplete="email"
              placeholder="you@lab.org"
              value={email}
              invalid={!!error}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send reset link"}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <button onClick={() => onSwitch("signin")} className="font-semibold text-primary hover:underline">
          Back to sign in
        </button>
      </p>
    </div>
  );
}
