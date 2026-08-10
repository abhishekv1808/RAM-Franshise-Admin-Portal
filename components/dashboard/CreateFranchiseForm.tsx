"use client";

import { useState, type ElementType, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Building2,
  MapPin,
  UserRound,
  Sparkles,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
  Hash,
} from "lucide-react";

import { createFranchise } from "@/app/dashboard/franchises/actions";
import {
  createFranchiseSchema,
  type CreateFranchiseInput,
} from "@/app/dashboard/franchises/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/* Ambiguous glyphs (0/O, 1/l/I) are left out — these credentials get read aloud
   and retyped by franchise admins. */
const PW_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789@#$%&";

function generatePassword(length = 14) {
  const buf = new Uint32Array(length);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => PW_ALPHABET[n % PW_ALPHABET.length]).join("");
}

export function CreateFranchiseForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [pincodeDraft, setPincodeDraft] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [success, setSuccess] = useState<{ name: string; email: string; password: string } | null>(
    null,
  );

  const {
    register,
    handleSubmit,
    control,
    setError,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateFranchiseInput>({
    resolver: zodResolver(createFranchiseSchema),
    defaultValues: {
      name: "",
      code: "",
      city: "",
      pincodes: [],
      commission: 0,
      adminEmail: "",
      adminName: "",
      adminPassword: "",
      contactPhone: "",
    },
  });

  const values = watch();
  const pincodes = values.pincodes ?? [];

  function addPincode() {
    const v = pincodeDraft.trim();
    if (!/^\d{6}$/.test(v)) return;
    if (!pincodes.includes(v)) setValue("pincodes", [...pincodes, v], { shouldValidate: true });
    setPincodeDraft("");
  }

  function onPincodeKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addPincode();
    }
    if (e.key === "Backspace" && !pincodeDraft && pincodes.length) {
      setValue("pincodes", pincodes.slice(0, -1), { shouldValidate: true });
    }
  }

  async function onSubmit(v: CreateFranchiseInput) {
    setFormError(null);
    const result = await createFranchise({ ...v, code: v.code.toUpperCase() });
    if (result.ok) {
      setSuccess({ name: v.name, email: v.adminEmail, password: v.adminPassword });
      return;
    }
    if (result.field) {
      setError(result.field, { message: result.error });
    } else {
      setFormError(result.error);
    }
  }

  if (success) {
    return (
      <SuccessPanel
        {...success}
        onAddAnother={() => {
          reset();
          setPincodeDraft("");
          setShowPw(false);
          setSuccess(null);
          router.refresh();
        }}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <div className="grid gap-5 lg:grid-cols-3 lg:items-start">
        {/* ─────────── Form column ─────────── */}
        <div className="space-y-5 lg:col-span-2">
          {formError && (
            <div className="flex items-start gap-2.5 rounded-[var(--radius-card)] border border-destructive/25 bg-destructive/5 px-4 py-3 text-[13px] text-destructive">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Step 1 — franchise details */}
          <Card>
            <SectionTitle step={1} icon={Building2} hint="Shown across the dashboard and reports">
              Franchise details
            </SectionTitle>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="name" label="Franchise name" error={errors.name?.message}>
                <Input id="name" placeholder="Mysuru Franchise" aria-invalid={!!errors.name} {...register("name")} />
              </Field>
              <Field
                id="code"
                label="Code"
                error={errors.code?.message}
                hint="Uppercase — appears in invoice numbers"
              >
                <Input
                  id="code"
                  placeholder="MYS"
                  className="font-mono uppercase tracking-[0.08em]"
                  maxLength={10}
                  aria-invalid={!!errors.code}
                  {...register("code", {
                    onChange: (e) => (e.target.value = e.target.value.toUpperCase()),
                  })}
                />
              </Field>
              <Field id="city" label="City" error={errors.city?.message}>
                <Input id="city" placeholder="Mysuru" aria-invalid={!!errors.city} {...register("city")} />
              </Field>
              <Field
                id="commission"
                label="Commission"
                error={errors.commission?.message}
                hint="Share of each closed deal paid to this franchise"
              >
                <div className="relative">
                  <Input
                    id="commission"
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    className="pr-9 tabular-nums"
                    aria-invalid={!!errors.commission}
                    {...register("commission", { valueAsNumber: true })}
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] font-medium text-muted-foreground/50">
                    %
                  </span>
                </div>
              </Field>
            </div>
          </Card>

          {/* Step 2 — territory */}
          <Card>
            <SectionTitle
              step={2}
              icon={MapPin}
              hint="Incoming leads are routed by pincode"
              action={
                pincodes.length > 0 ? (
                  <span className="rounded-full bg-brand-navy/[0.07] px-2.5 py-0.5 text-[11px] font-semibold text-brand-navy">
                    {pincodes.length} added
                  </span>
                ) : undefined
              }
            >
              Territory pincodes
            </SectionTitle>
            <Controller
              control={control}
              name="pincodes"
              render={() => (
                <Field
                  id="pincode-draft"
                  label="Pincodes"
                  error={errors.pincodes?.message}
                  hint="Type a 6-digit pincode and press Enter or comma"
                >
                  <div
                    className={cn(
                      "min-h-9 rounded-[var(--radius-input)] border bg-white px-2 py-1.5 shadow-[var(--shadow-xs)] transition-all duration-[var(--transition-fast)]",
                      "focus-within:border-ring focus-within:shadow-[var(--shadow-sm)] focus-within:ring-[3px] focus-within:ring-ring/20",
                      errors.pincodes ? "border-destructive" : "border-border/60",
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      {pincodes.map((p) => (
                        <span
                          key={p}
                          className="inline-flex items-center gap-1 rounded-md bg-brand-navy/[0.07] py-0.5 pl-2 pr-1 font-mono text-xs font-medium text-brand-navy"
                        >
                          {p}
                          <button
                            type="button"
                            aria-label={`Remove pincode ${p}`}
                            onClick={() =>
                              setValue(
                                "pincodes",
                                pincodes.filter((x) => x !== p),
                                { shouldValidate: true },
                              )
                            }
                            className="rounded p-0.5 text-brand-navy/50 transition-colors hover:bg-brand-navy/10 hover:text-brand-navy"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      <input
                        id="pincode-draft"
                        value={pincodeDraft}
                        onChange={(e) => setPincodeDraft(e.target.value.replace(/\D/g, ""))}
                        onKeyDown={onPincodeKey}
                        onBlur={addPincode}
                        inputMode="numeric"
                        maxLength={6}
                        placeholder={pincodes.length ? "Add another…" : "570001"}
                        className="min-w-[110px] flex-1 bg-transparent px-1 py-0.5 font-mono text-sm outline-none placeholder:font-sans placeholder:text-muted-foreground/50"
                      />
                    </div>
                  </div>
                </Field>
              )}
            />
          </Card>

          {/* Step 3 — admin account */}
          <Card>
            <SectionTitle
              step={3}
              icon={UserRound}
              hint="You can change the password later from the franchise page"
            >
              Franchise admin
            </SectionTitle>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field id="adminName" label="Admin name" error={errors.adminName?.message}>
                <Input id="adminName" placeholder="Ravi Kumar" aria-invalid={!!errors.adminName} {...register("adminName")} />
              </Field>
              <Field
                id="adminEmail"
                label="Admin email"
                error={errors.adminEmail?.message}
                hint="Used as their sign-in username"
              >
                <Input
                  id="adminEmail"
                  type="email"
                  placeholder="mysuru@rightassetsmanagement.com"
                  aria-invalid={!!errors.adminEmail}
                  {...register("adminEmail")}
                />
              </Field>
              <Field
                id="adminPassword"
                label="Password"
                error={errors.adminPassword?.message}
                hint="At least 8 characters — share it with the admin securely"
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setValue("adminPassword", generatePassword(), { shouldValidate: true });
                      setShowPw(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-navy/70 transition-colors hover:text-brand-navy"
                  >
                    <Sparkles className="h-3 w-3" /> Generate
                  </button>
                }
              >
                <div className="relative">
                  <Input
                    id="adminPassword"
                    type={showPw ? "text" : "password"}
                    placeholder="Set a password"
                    autoComplete="new-password"
                    className={cn("pr-10", showPw && "font-mono")}
                    aria-invalid={!!errors.adminPassword}
                    {...register("adminPassword")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    tabIndex={-1}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground/50 transition-colors hover:text-foreground"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>
              <Field id="contactPhone" label="Contact phone" error={errors.contactPhone?.message}>
                <Input id="contactPhone" placeholder="+91 98xxx xxxxx" aria-invalid={!!errors.contactPhone} {...register("contactPhone")} />
              </Field>
            </div>
          </Card>

          {/* Actions */}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/dashboard/franchises")}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-brand-navy text-white shadow-[0_2px_8px_rgba(27,58,107,0.25)] hover:bg-brand-navy/90"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Creating…
                </>
              ) : (
                <>
                  Create franchise <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>

        {/* ─────────── Live summary ─────────── */}
        <aside className="space-y-5 lg:sticky lg:top-[80px]">
          <SummaryCard values={values} pincodes={pincodes} />
          <Card className="bg-gradient-to-br from-brand-navy/[0.04] to-transparent">
            <SectionTitle icon={ShieldCheck}>What happens next</SectionTitle>
            <ol className="space-y-3">
              {[
                "The admin account is created instantly — no email invite or verification step.",
                "They sign in at the login page with the email and password you set above.",
                "Leads from these pincodes are routed to this franchise automatically.",
              ].map((text, i) => (
                <li key={i} className="flex gap-2.5 text-[12px] leading-relaxed text-muted-foreground/80">
                  <span className="mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-navy/10 text-[10px] font-bold text-brand-navy">
                    {i + 1}
                  </span>
                  {text}
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </form>
  );
}

/* ── Live preview of what will be created ── */
function SummaryCard({
  values,
  pincodes,
}: {
  values: CreateFranchiseInput;
  pincodes: string[];
}) {
  const checks = [
    Boolean(values.name?.trim()),
    Boolean(values.code?.trim()),
    Boolean(values.city?.trim()),
    pincodes.length > 0,
    Boolean(values.adminName?.trim()),
    Boolean(values.adminEmail?.trim()),
    (values.adminPassword?.length ?? 0) >= 8,
    Boolean(values.contactPhone?.trim()),
  ];
  const done = checks.filter(Boolean).length;
  const ready = done === checks.length;
  const commission = Number.isFinite(values.commission) ? values.commission : 0;

  return (
    <Card>
      <SectionTitle icon={Hash}>Summary</SectionTitle>

      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-navy/10 to-brand-navy/[0.03] text-base font-bold text-brand-navy ring-1 ring-brand-navy/[0.06]">
          {values.name?.trim()?.charAt(0)?.toUpperCase() || "F"}
        </span>
        <div className="min-w-0">
          <p
            className={cn(
              "truncate text-[14px] font-semibold",
              values.name?.trim() ? "text-foreground" : "text-muted-foreground/40",
            )}
          >
            {values.name?.trim() || "Franchise name"}
          </p>
          <p className="font-mono text-[11px] tracking-wide text-muted-foreground/50">
            {values.code?.trim() || "CODE"}
          </p>
        </div>
      </div>

      <dl className="mt-4 divide-y divide-border/30">
        <SummaryRow label="City">{values.city?.trim() || "—"}</SummaryRow>
        <SummaryRow label="Commission">{commission}%</SummaryRow>
        <SummaryRow label="Pincodes">
          {pincodes.length ? `${pincodes.length} assigned` : "—"}
        </SummaryRow>
        <SummaryRow label="Admin">{values.adminEmail?.trim() || "—"}</SummaryRow>
      </dl>

      <div className="mt-4 border-t border-border/30 pt-4">
        <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide">
          <span className="text-muted-foreground/60">{ready ? "Ready to create" : "Completeness"}</span>
          <span className={cn("tabular-nums", ready ? "text-emerald-600" : "text-muted-foreground/60")}>
            {done}/{checks.length}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              ready ? "bg-emerald-500" : "bg-brand-navy/60",
            )}
            style={{ width: `${(done / checks.length) * 100}%` }}
          />
        </div>
      </div>
    </Card>
  );
}

function SummaryRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="text-[12px] text-muted-foreground/70">{label}</dt>
      <dd className="min-w-0 truncate text-right text-[12px] font-medium text-foreground">
        {children}
      </dd>
    </div>
  );
}

/* ── Post-create credential hand-off ── */
function SuccessPanel({
  name,
  email,
  password,
  onAddAnother,
}: {
  name: string;
  email: string;
  password: string;
  onAddAnother: () => void;
}) {
  const router = useRouter();

  return (
    <div className="mx-auto max-w-xl">
      <Card className="border-emerald-200/70">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-500/10">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-heading text-base font-bold text-foreground">Franchise created</p>
            <p className="mt-1 text-[13px] text-muted-foreground/80">
              <span className="font-medium text-foreground">{name}</span> is live. Share these
              sign-in credentials with the admin securely — the password isn&apos;t shown again.
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-2 rounded-[var(--radius-input)] border border-border/50 bg-muted/25 p-3">
          <CopyRow label="Email" value={email} />
          <CopyRow label="Password" value={password} mono />
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onAddAnother}>
            Add another
          </Button>
          <Button
            onClick={() => router.push("/dashboard/franchises")}
            className="bg-brand-navy text-white hover:bg-brand-navy/90"
          >
            Back to franchises <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </Card>
    </div>
  );
}

function CopyRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked (insecure context / denied) — the value is visible anyway */
    }
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/50">
          {label}
        </p>
        <p className={cn("truncate text-[13px] text-foreground", mono && "font-mono")}>{value}</p>
      </div>
      <Button type="button" variant="outline" size="icon-sm" onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
        {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      </Button>
    </div>
  );
}

/* ── Shared building blocks (match the franchise detail / dashboard aesthetic) ── */
function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border border-border/40 bg-white p-5 shadow-[var(--shadow-sm)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

function SectionTitle({
  step,
  icon: Icon,
  hint,
  action,
  children,
}: {
  step?: number;
  icon: ElementType;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-navy/[0.07] text-[11px] font-bold text-brand-navy">
          {step ?? <Icon className="h-3.5 w-3.5" />}
        </span>
        <div className="min-w-0">
          <p className="font-heading text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground/60">
            {children}
          </p>
          {hint && <p className="mt-0.5 text-[12px] text-muted-foreground/60">{hint}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  action,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label
          htmlFor={id}
          className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60"
        >
          {label}
        </Label>
        {action}
      </div>
      {children}
      {error ? (
        <p className="flex items-center gap-1.5 text-[11px] text-destructive">
          <AlertCircle className="h-3 w-3 shrink-0" /> {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground/60">{hint}</p>
      ) : null}
    </div>
  );
}
