"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Building2,
  Clock,
  CalendarClock,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRightLeft,
  Copy,
  Check,
  Route,
  MessageSquare,
  StickyNote,
  Tag,
  Workflow,
  Briefcase,
} from "lucide-react";

import {
  saveLeadNotes,
  reassignLead,
  updateLeadStatus,
} from "@/app/dashboard/leads/actions";
import {
  LEAD_STATUSES,
  type LeadStatus,
  type LeadDetail,
  type LeadActivity,
  type LeadDuplicate,
} from "@/app/dashboard/leads/schema";
import { Button } from "@/components/ui/button";
import {
  LeadStatusBadge,
  LeadSourceBadge,
  STATUS_STYLES,
  STATUS_DOT,
} from "@/components/dashboard/LeadsTable";
import { cn } from "@/lib/utils";

type Franchise = { id: string; name: string; code: string };

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function timeAgo(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}

function describe(a: LeadActivity): { icon: React.ElementType; text: ReactNode } {
  const d = a.details ?? {};
  const clean = (v: unknown) => String(v ?? "").replace(/_/g, " ");
  switch (a.action) {
    case "lead_routed":
      return {
        icon: Route,
        text: (
          <>
            Routed to <Mono>{String(d.franchise_code ?? "?")}</Mono>{" "}
            <span className="text-muted-foreground/60">({clean(d.reason)})</span>
          </>
        ),
      };
    case "status_changed":
      return {
        icon: Workflow,
        text: (
          <>
            Status <Chip>{clean(d.from)}</Chip> → <Chip>{clean(d.to)}</Chip>
          </>
        ),
      };
    case "lead_reassigned":
      return {
        icon: ArrowRightLeft,
        text: (
          <>
            Reassigned <Mono>{String(d.from_franchise ?? "?")}</Mono> →{" "}
            <Mono>{String(d.to_franchise ?? "?")}</Mono>
          </>
        ),
      };
    default:
      return { icon: Clock, text: clean(a.action) };
  }
}

/** Friendly routing explanation derived from the lead_routed audit entry. */
function routingInfo(timeline: LeadActivity[], franchiseCode: string | null) {
  const routed = timeline.find((a) => a.action === "lead_routed");
  const reason = String(routed?.details?.reason ?? "");
  if (reason === "pincode_match") return { label: "Matched by pincode", tone: "emerald" as const };
  if (reason === "no_match_hq_pool") return { label: "No franchise for this pincode → Head Office", tone: "amber" as const };
  if (reason === "no_pincode_hq_pool") return { label: "No pincode provided → Head Office", tone: "amber" as const };
  // No audit entry — infer from the assignment.
  if (franchiseCode === "HQ") return { label: "Head Office pool", tone: "amber" as const };
  if (franchiseCode) return { label: "Assigned to franchise", tone: "navy" as const };
  return { label: "Unassigned", tone: "slate" as const };
}

export function LeadDetailView({
  lead: initialLead,
  timeline: initialTimeline,
  duplicates,
  franchises,
  canReassign,
  basePath,
}: {
  lead: LeadDetail;
  timeline: LeadActivity[];
  duplicates: LeadDuplicate[];
  franchises: Franchise[];
  canReassign: boolean;
  basePath: string;
}) {
  const [lead, setLead] = useState(initialLead);
  const [timeline, setTimeline] = useState(initialTimeline);
  const [notes, setNotes] = useState(initialLead.notes ?? "");
  const [savedNotes, setSavedNotes] = useState(initialLead.notes ?? "");
  const [notesState, setNotesState] = useState<"idle" | "saving" | "saved">("idle");
  const [statusBusy, setStatusBusy] = useState(false);
  const [reassignTo, setReassignTo] = useState("");
  const [reassignBusy, setReassignBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isConsultation =
    lead.source === "Booking Widget" || (lead.message?.startsWith("Consultation booked") ?? false);
  const route = routingInfo(timeline, lead.franchise_code);
  const notesDirty = notes !== savedNotes;

  async function changeStatus(to: LeadStatus) {
    if (to === lead.work_status || statusBusy) return;
    const from = lead.work_status;
    setStatusBusy(true);
    setActionError(null);
    const res = await updateLeadStatus(lead.id, from, to);
    setStatusBusy(false);
    if (res.ok) {
      setLead({ ...lead, work_status: to });
      setTimeline((t) => [
        { id: `local-${Date.now()}`, action: "status_changed", details: { from, to }, created_at: new Date().toISOString() },
        ...t,
      ]);
    } else setActionError(res.error);
  }

  async function save() {
    setNotesState("saving");
    setActionError(null);
    const res = await saveLeadNotes(lead.id, notes);
    if (res.ok) {
      setSavedNotes(notes);
      setNotesState("saved");
      setTimeout(() => setNotesState("idle"), 1500);
    } else {
      setNotesState("idle");
      setActionError(res.error);
    }
  }

  async function doReassign() {
    if (!reassignTo) return;
    setReassignBusy(true);
    setActionError(null);
    const res = await reassignLead(lead.id, reassignTo);
    setReassignBusy(false);
    if (res.ok) {
      setLead({ ...lead, franchise_id: res.franchiseId, franchise_name: res.franchiseName, franchise_code: res.franchiseCode });
      setReassignTo("");
      setTimeline((t) => [
        { id: `local-${Date.now()}`, action: "lead_reassigned", details: { to_franchise: res.franchiseCode }, created_at: new Date().toISOString() },
        ...t,
      ]);
    } else setActionError(res.error);
  }

  const selectCls =
    "h-9 w-full appearance-none rounded-[var(--radius-input)] border border-border/60 bg-white px-3 pr-8 text-[13px] font-medium text-foreground shadow-[var(--shadow-xs)] outline-none transition-all duration-[var(--transition-fast)] hover:border-border focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20";

  return (
    <div className="mx-auto w-full max-w-[1400px] px-6 py-7 lg:px-8">
      {actionError && (
        <div className="mb-5 flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/[0.06] px-3.5 py-2.5 text-sm text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {actionError}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        {/* ── Main column ── */}
        <div className="space-y-5 lg:col-span-2">
          {/* Hero — identity, badges, and contact in one place */}
          <Card className="p-0">
            <div className="flex flex-wrap items-start gap-4 p-5">
              <Link
                href={basePath}
                className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/50 bg-white text-muted-foreground shadow-[var(--shadow-xs)] transition-colors hover:border-border hover:text-foreground"
                aria-label="Back to leads"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>

              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-navy/10 to-brand-navy/[0.03] text-lg font-bold text-brand-navy ring-1 ring-brand-navy/[0.06]">
                {lead.full_name?.charAt(0)?.toUpperCase() ?? "L"}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
                    {lead.full_name}
                  </h2>
                  <LeadStatusBadge status={lead.work_status} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <LeadSourceBadge source={lead.source} />
                  <span className="inline-flex items-center gap-1 rounded-md bg-brand-navy/[0.07] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-navy">
                    <Building2 className="h-3 w-3" /> {lead.franchise_code ?? "Unassigned"}
                  </span>
                  <span className="text-[11px] text-muted-foreground/50">
                    Created {timeAgo(lead.created_at)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${lead.phone}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-navy px-3.5 py-2 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(27,58,107,0.25)] transition-all duration-150 hover:bg-brand-navy/90 active:scale-[0.97]"
                >
                  <Phone className="h-4 w-4" /> Call
                </a>
                {lead.email && (
                  <a
                    href={`mailto:${lead.email}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-border/50 bg-white px-3.5 py-2 text-[13px] font-semibold text-foreground shadow-[var(--shadow-xs)] transition-colors hover:border-border"
                  >
                    <Mail className="h-4 w-4" /> Email
                  </a>
                )}
              </div>
            </div>

            {/* Contact strip — the one place phone/email/pincode live, each copyable */}
            <div className="grid gap-px border-t border-border/30 bg-border/30 sm:grid-cols-3">
              <ContactCell icon={Phone} label="Phone" value={lead.phone} href={`tel:${lead.phone}`} mono />
              <ContactCell icon={Mail} label="Email" value={lead.email} href={lead.email ? `mailto:${lead.email}` : undefined} />
              <ContactCell icon={MapPin} label="Pincode" value={lead.pincode} mono />
            </div>
          </Card>

          {/* Pipeline — click a stage to move the lead */}
          <Card>
            <div className="flex items-center justify-between gap-3">
              <SectionTitle icon={Workflow}>Pipeline</SectionTitle>
              {statusBusy && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground/50" />}
            </div>
            <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1">
              {LEAD_STATUSES.map((s, i) => {
                const currentIndex = LEAD_STATUSES.findIndex((x) => x.key === lead.work_status);
                const active = s.key === lead.work_status;
                const done = currentIndex > -1 && i < currentIndex;
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => changeStatus(s.key)}
                    disabled={statusBusy}
                    aria-current={active ? "step" : undefined}
                    className={cn(
                      "min-w-[104px] flex-1 rounded-xl border px-3 py-2.5 text-left transition-all duration-150",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy/25",
                      active
                        ? cn("border-transparent shadow-[var(--shadow-xs)]", STATUS_STYLES[s.key])
                        : done
                          ? "border-transparent bg-brand-navy/[0.05] text-brand-navy hover:bg-brand-navy/[0.08]"
                          : "border-border/50 bg-white text-muted-foreground/70 hover:border-border hover:text-foreground",
                      statusBusy && "cursor-wait opacity-70",
                    )}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          active || done ? STATUS_DOT[s.key] ?? "bg-brand-navy" : "bg-muted-foreground/25",
                        )}
                      />
                      <span className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                        Step {i + 1}
                      </span>
                    </span>
                    <span className="mt-1 block truncate text-[12px] font-semibold">{s.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground/50">
              Click a stage to move this lead. Every change is recorded below.
            </p>
          </Card>

          {/* Consultation / Message */}
          {lead.message && (
            <Card>
              <SectionTitle icon={isConsultation ? CalendarClock : MessageSquare}>
                {isConsultation ? "Consultation" : "Message"}
              </SectionTitle>
              <div className="mt-3 space-y-1.5 rounded-xl bg-muted/30 p-4">
                {lead.message.split("\n").filter(Boolean).map((line, i) => {
                  const m = line.match(/^([^:—]+)[:—]\s*(.+)$/);
                  return m ? (
                    <p key={i} className="text-[13px] text-foreground">
                      <span className="font-semibold text-muted-foreground">{m[1].trim()}:</span> {m[2].trim()}
                    </p>
                  ) : (
                    <p key={i} className="text-[13px] font-medium text-foreground">{line}</p>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Notes */}
          <Card>
            <div className="flex items-center justify-between gap-3">
              <SectionTitle icon={StickyNote}>Internal Notes</SectionTitle>
              {notesDirty && (
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Unsaved changes
                </span>
              )}
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              placeholder="Add internal notes about this lead…"
              className="mt-3 w-full resize-y rounded-xl border border-border/50 bg-muted/30 px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-brand-navy/20 focus:bg-white"
            />
            <div className="mt-2.5 flex items-center gap-2.5">
              <Button
                onClick={save}
                disabled={notesState === "saving" || !notesDirty}
                variant="outline"
                size="sm"
              >
                {notesState === "saving" && <Loader2 className="h-4 w-4 animate-spin" />} Save notes
              </Button>
              {notesState === "saved" && (
                <span className="flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                </span>
              )}
              {notesDirty && notesState !== "saving" && (
                <button
                  type="button"
                  onClick={() => setNotes(savedNotes)}
                  className="text-xs font-medium text-muted-foreground/60 transition-colors hover:text-foreground"
                >
                  Discard
                </button>
              )}
            </div>
          </Card>

          {/* Activity timeline */}
          <Card>
            <SectionTitle icon={Clock}>Activity</SectionTitle>
            {timeline.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground/60">No activity yet.</p>
            ) : (
              <ol className="mt-4 space-y-1">
                {timeline.map((a, i) => {
                  const { icon: Icon, text } = describe(a);
                  return (
                    <li key={a.id} className="relative flex gap-3 pb-1">
                      <div className="flex flex-col items-center">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-navy/[0.06] text-brand-navy">
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        {i < timeline.length - 1 && <span className="mt-1 w-px flex-1 bg-border/50" />}
                      </div>
                      <div className="min-w-0 flex-1 pb-3">
                        <p className="text-[13px] font-medium text-foreground">{text}</p>
                        <p className="text-[11px] text-muted-foreground/60" title={fmtDateTime(a.created_at)}>
                          {fmtDateTime(a.created_at)} · {timeAgo(a.created_at)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>

        {/* ── Sidebar ── */}
        <div className="space-y-5">
          {/* Lead details — metadata only; contact lives in the hero strip */}
          <Card>
            <SectionTitle icon={Tag}>Lead Details</SectionTitle>
            <dl className="mt-3 divide-y divide-border/30">
              <DetailRow icon={Tag} label="Source" capitalize>
                {lead.source ? lead.source.replace(/_/g, " ") : "—"}
              </DetailRow>
              {lead.service_interested && (
                <DetailRow icon={Briefcase} label="Service">{lead.service_interested}</DetailRow>
              )}
              <DetailRow icon={Clock} label="Created">{fmtDateTime(lead.created_at)}</DetailRow>
              {lead.assigned_at && (
                <DetailRow icon={CalendarClock} label="Assigned">{fmtDateTime(lead.assigned_at)}</DetailRow>
              )}
            </dl>
          </Card>

          {/* Routing */}
          <Card>
            <SectionTitle icon={Route}>Routing</SectionTitle>
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-muted/30 p-3.5">
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold",
                  lead.franchise_code === "HQ"
                    ? "bg-brand-gold/15 text-brand-navy"
                    : "bg-brand-navy/10 text-brand-navy",
                )}
              >
                <Building2 className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-foreground">
                  {lead.franchise_name ?? lead.franchise_code ?? "Unassigned"}
                </p>
                <span
                  className={cn(
                    "mt-1 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                    route.tone === "emerald" && "bg-emerald-50 text-emerald-700",
                    route.tone === "amber" && "bg-amber-50 text-amber-700",
                    route.tone === "navy" && "bg-brand-navy/[0.07] text-brand-navy",
                    route.tone === "slate" && "bg-slate-100 text-slate-600",
                  )}
                >
                  {route.label}
                </span>
              </div>
            </div>

            {canReassign && (
              <div className="mt-4 border-t border-border/30 pt-4">
                <label
                  htmlFor="reassign"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60"
                >
                  Reassign franchise
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <select
                      id="reassign"
                      value={reassignTo}
                      onChange={(e) => setReassignTo(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">Choose franchise…</option>
                      {franchises
                        .filter((f) => f.id !== lead.franchise_id)
                        .map((f) => (
                          <option key={f.id} value={f.id}>{f.name} ({f.code})</option>
                        ))}
                    </select>
                    <ArrowRightLeft className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/40" />
                  </div>
                  <Button
                    onClick={doReassign}
                    disabled={!reassignTo || reassignBusy}
                    size="sm"
                    className="shrink-0 bg-brand-navy hover:bg-brand-navy/90"
                  >
                    {reassignBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Move"}
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {/* Duplicates */}
          {duplicates.length > 0 && (
            <Card className="border-amber-200/70 bg-amber-50/40">
              <SectionTitle icon={Copy}>
                Possible duplicate{duplicates.length > 1 ? "s" : ""}
              </SectionTitle>
              <p className="mt-1 text-[12px] text-amber-700/80">
                This number has {duplicates.length} other {duplicates.length === 1 ? "enquiry" : "enquiries"}.
              </p>
              <ul className="mt-2.5 space-y-1.5">
                {duplicates.map((d) => (
                  <li key={d.id}>
                    <Link
                      href={`${basePath}/${d.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white/70 px-3 py-2 text-[13px] text-amber-900 ring-1 ring-amber-200/60 transition-colors hover:bg-white"
                    >
                      <span className="truncate font-medium">{d.full_name}</span>
                      <span className="shrink-0 text-[11px] text-amber-700/70">
                        {d.work_status.replace(/_/g, " ")}
                        {d.franchise_code ? ` · ${d.franchise_code}` : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Small building blocks ── */
function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border/40 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

function SectionTitle({ icon: Icon, children }: { icon: React.ElementType; children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 font-heading text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground/60">
      <Icon className="h-3.5 w-3.5" /> {children}
    </p>
  );
}

/**
 * `capitalize` is opt-in: applying it blindly mangles values that carry their
 * own casing — an email renders as "Rk2002608@Gmail.Com".
 */
function DetailRow({
  icon: Icon,
  label,
  capitalize,
  children,
}: {
  icon: React.ElementType;
  label: string;
  capitalize?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span className="flex items-center gap-2 text-[13px] text-muted-foreground/70">
        <Icon className="h-3.5 w-3.5 text-muted-foreground/40" /> {label}
      </span>
      <span
        className={cn(
          "min-w-0 truncate text-right text-[13px] font-medium text-foreground",
          capitalize && "capitalize",
        )}
      >
        {children}
      </span>
    </div>
  );
}

function ContactCell({
  icon: Icon,
  label,
  value,
  href,
  mono,
}: {
  icon: React.ElementType;
  label: string;
  value: string | null;
  href?: string;
  mono?: boolean;
}) {
  return (
    <div className="group flex items-center gap-2.5 bg-white px-5 py-3">
      <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground/40" />
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground/50">
          {label}
        </p>
        {value ? (
          href ? (
            <a
              href={href}
              className={cn(
                "block truncate text-[13px] text-foreground transition-colors hover:text-brand-navy",
                mono && "font-mono",
              )}
            >
              {value}
            </a>
          ) : (
            <p className={cn("truncate text-[13px] text-foreground", mono && "font-mono")}>{value}</p>
          )
        ) : (
          <p className="text-[13px] text-muted-foreground/40">—</p>
        )}
      </div>
      {value && <CopyButton value={value} label={label} />}
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${label.toLowerCase()}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* clipboard blocked — the value is selectable anyway */
        }
      }}
      className="shrink-0 rounded-md p-1.5 text-muted-foreground/40 opacity-0 transition-all duration-150 hover:bg-muted/60 hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
    </button>
  );
}

function Mono({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[12px] font-semibold text-brand-navy">{children}</span>;
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold capitalize text-muted-foreground">
      {children}
    </span>
  );
}
