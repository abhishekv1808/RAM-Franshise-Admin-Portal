import Link from "next/link";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { ActivityFilters } from "@/components/dashboard/ActivityFilters";
import {
  describeActivity,
  actionsForGroup,
  toneForAction,
  TONE_STYLES,
  type ActivityRecord,
} from "@/lib/activity";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const diff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export default async function ActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ f?: string; type?: string; from?: string; to?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const supabase = await createClient();

  // RLS scopes this to the viewer (super_admin = all; a franchise_admin would
  // only ever see their own — though middleware keeps them out of /dashboard).
  let q = supabase
    .from("activity_logs")
    .select("id, action, entity_type, entity_id, details, actor_id, created_at, franchises(code)", {
      count: "exact",
    })
    .order("created_at", { ascending: false });

  if (sp.f) q = q.eq("franchise_id", sp.f);
  const actions = actionsForGroup(sp.type);
  if (actions) q = q.in("action", actions);
  if (sp.from) q = q.gte("created_at", `${sp.from}T00:00:00`);
  if (sp.to) q = q.lte("created_at", `${sp.to}T23:59:59.999`);

  const { data: raw, count } = await q.range(offset, offset + PAGE_SIZE - 1);
  const logs = raw ?? [];

  // Resolve actor names + payment amounts for this page (no FK embeds for these).
  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter(Boolean))] as string[];
  const payIds = [...new Set(logs.filter((l) => l.entity_type === "payment").map((l) => l.entity_id).filter(Boolean))] as string[];
  const [{ data: actors }, { data: pays }] = await Promise.all([
    actorIds.length ? supabase.from("profiles").select("id, full_name, email").in("id", actorIds) : Promise.resolve({ data: [] }),
    payIds.length ? supabase.from("payments").select("id, amount").in("id", payIds) : Promise.resolve({ data: [] }),
  ]);
  const actorMap = new Map((actors ?? []).map((a) => [a.id, a.full_name || a.email || "—"]));
  const payMap = new Map((pays ?? []).map((p) => [p.id, Number(p.amount)]));

  const { data: franchises } = await supabase.from("franchises").select("id, name, code").order("created_at");

  const rows: (ActivityRecord & { paymentAmount: number | null })[] = logs.map((l) => ({
    id: l.id,
    action: l.action,
    entity_type: l.entity_type,
    entity_id: l.entity_id,
    details: l.details,
    created_at: l.created_at,
    franchise_code: (l.franchises as unknown as { code: string } | null)?.code ?? null,
    actor_name: l.actor_id ? actorMap.get(l.actor_id) ?? "—" : "System",
    paymentAmount: l.entity_id ? payMap.get(l.entity_id) ?? null : null,
  }));

  // Rows arrive newest-first, so consecutive same-day events group cleanly.
  const groups: { label: string; items: typeof rows }[] = [];
  for (const r of rows) {
    const label = dayLabel(r.created_at);
    const last = groups[groups.length - 1];
    if (last?.label === label) last.items.push(r);
    else groups.push({ label, items: [r] });
  }

  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(sp.f || sp.type || sp.from || sp.to);
  const rangeStart = total === 0 ? 0 : offset + 1;
  const rangeEnd = offset + rows.length;

  const pageLink = (p: number) => {
    const params = new URLSearchParams();
    if (sp.f) params.set("f", sp.f);
    if (sp.type) params.set("type", sp.type);
    if (sp.from) params.set("from", sp.from);
    if (sp.to) params.set("to", sp.to);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/dashboard/activity?${qs}` : "/dashboard/activity";
  };

  return (
    <div className="mx-auto w-full max-w-[1100px] px-6 py-7 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-heading text-xl font-bold tracking-tight text-brand-navy">Activity</h2>
          <p className="mt-1 text-sm text-muted-foreground/70">
            Every routing, status, payment, and franchise change — newest first.
          </p>
        </div>
        <span className="inline-flex items-baseline gap-1.5 rounded-full bg-brand-navy/[0.06] px-3 py-1.5 text-[12px] font-semibold text-brand-navy">
          <span className="tabular-nums">{total.toLocaleString("en-IN")}</span>
          <span className="font-medium text-brand-navy/60">
            {hasFilters ? "matching events" : total === 1 ? "event" : "events"}
          </span>
        </span>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-card)] border border-border/40 bg-white shadow-[var(--shadow-sm)]">
        <ActivityFilters franchises={franchises ?? []} current={sp} />

        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-navy/10 to-brand-navy/[0.03] ring-1 ring-brand-navy/[0.06]">
              <Inbox className="h-6 w-6 text-brand-navy/60" />
            </div>
            <p className="font-heading text-base font-bold text-foreground">
              {hasFilters ? "No matching activity" : "No activity yet"}
            </p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground/70">
              {hasFilters
                ? "Nothing was logged for these filters. Try widening the date range."
                : "Events appear here as leads are routed, payments recorded, and franchises updated."}
            </p>
            {hasFilters && (
              <Link
                href="/dashboard/activity"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-navy px-4 py-2 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(27,58,107,0.25)] transition-all duration-150 hover:bg-brand-navy/90 active:scale-[0.97]"
              >
                Clear filters
              </Link>
            )}
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.label}>
              <div className="flex items-center gap-3 border-y border-border/20 bg-muted/25 px-5 py-2 first:border-t-0">
                <p className="font-heading text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground/60">
                  {group.label}
                </p>
                <span className="h-px flex-1 bg-border/40" />
                <span className="text-[11px] tabular-nums text-muted-foreground/50">
                  {group.items.length}
                </span>
              </div>

              <ul className="divide-y divide-border/15">
                {group.items.map((r) => {
                  const { icon: Icon, text } = describeActivity(r, r.paymentAmount);
                  const tone = toneForAction(r.action);
                  return (
                    <li
                      key={r.id}
                      className="flex items-center gap-3.5 px-5 py-3 transition-colors hover:bg-muted/20"
                    >
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-icon)] ring-1",
                          TONE_STYLES[tone],
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-foreground">{text}</p>
                        <p className="truncate text-[11px] text-muted-foreground/60">
                          by {r.actor_name}
                        </p>
                      </div>
                      {r.franchise_code && (
                        <span className="hidden shrink-0 rounded-md bg-brand-navy/[0.07] px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-brand-navy sm:inline-block">
                          {r.franchise_code}
                        </span>
                      )}
                      <span
                        className="w-[68px] shrink-0 text-right text-[11px] tabular-nums text-muted-foreground/60"
                        title={new Date(r.created_at).toLocaleString("en-IN")}
                      >
                        {timeLabel(r.created_at)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}

        {rows.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/30 px-5 py-3.5">
            <p className="text-[12px] text-muted-foreground/60">
              Showing <span className="font-semibold tabular-nums text-foreground">{rangeStart}</span>–
              <span className="font-semibold tabular-nums text-foreground">{rangeEnd}</span> of{" "}
              <span className="font-semibold tabular-nums text-foreground">{total}</span>
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <span className="mr-1 text-[12px] text-muted-foreground/50">
                  Page {page} of {totalPages}
                </span>
                <PagerLink href={pageLink(page - 1)} disabled={page <= 1}>
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </PagerLink>
                <PagerLink href={pageLink(page + 1)} disabled={page >= totalPages}>
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </PagerLink>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PagerLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const base =
    "inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition-all duration-150";
  if (disabled) {
    return (
      <span className={cn(base, "cursor-not-allowed border-border/40 text-muted-foreground/30")}>
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className={cn(
        base,
        "border-border/50 bg-white text-muted-foreground shadow-[var(--shadow-xs)] hover:border-border hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}
