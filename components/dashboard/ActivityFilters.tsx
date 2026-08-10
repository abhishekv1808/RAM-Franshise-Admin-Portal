"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { X, ChevronDown, CalendarDays, Building2, Loader2 } from "lucide-react";

import { ACTIVITY_TYPES } from "@/lib/activity";
import { cn } from "@/lib/utils";

type Franchise = { id: string; name: string; code: string };
type Current = { f?: string; type?: string; from?: string; to?: string };

export function ActivityFilters({
  franchises,
  current,
}: {
  franchises: Franchise[];
  current: Current;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function apply(next: Partial<Current>) {
    const merged = { ...current, ...next };
    const sp = new URLSearchParams();
    if (merged.f) sp.set("f", merged.f);
    if (merged.type) sp.set("type", merged.type);
    if (merged.from) sp.set("from", merged.from);
    if (merged.to) sp.set("to", merged.to);
    const qs = sp.toString();
    // Any filter change resets to page 1 — `page` is intentionally dropped.
    startTransition(() => router.push(qs ? `/dashboard/activity?${qs}` : "/dashboard/activity"));
  }

  const hasFilters = Boolean(current.f || current.type || current.from || current.to);
  const activeType = current.type ?? "";

  return (
    <div className="space-y-3 border-b border-border/30 px-5 py-4">
      {/* Activity type — segmented control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/40 p-1">
          {[{ key: "", label: "All activity" }, ...ACTIVITY_TYPES].map((t) => (
            <button
              key={t.key || "all"}
              type="button"
              onClick={() => apply({ type: t.key })}
              className={cn(
                "rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-all duration-150",
                activeType === t.key
                  ? "bg-white text-foreground shadow-[var(--shadow-xs)]"
                  : "text-muted-foreground/60 hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {pending && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground/50" />}
          {hasFilters && (
            <button
              type="button"
              onClick={() => startTransition(() => router.push("/dashboard/activity"))}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold text-muted-foreground/70 transition-colors hover:bg-muted/60 hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Franchise + date range */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Building2 className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/50" />
          <select
            aria-label="Filter by franchise"
            value={current.f ?? ""}
            onChange={(e) => apply({ f: e.target.value })}
            className={cn(
              "h-9 appearance-none rounded-[var(--radius-input)] border border-border/60 bg-white pl-8 pr-8 text-[13px] font-medium text-foreground shadow-[var(--shadow-xs)] outline-none",
              "transition-all duration-[var(--transition-fast)] hover:border-border",
              "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20",
            )}
          >
            <option value="">All franchises</option>
            {franchises.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.code})
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/50" />
        </div>

        <div className="flex h-9 items-center gap-1 rounded-[var(--radius-input)] border border-border/60 bg-white px-2.5 shadow-[var(--shadow-xs)] transition-all duration-[var(--transition-fast)] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/20">
          <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
          <input
            type="date"
            aria-label="From date"
            max={current.to || undefined}
            value={current.from ?? ""}
            onChange={(e) => apply({ from: e.target.value })}
            className="w-[112px] bg-transparent text-[12px] text-foreground outline-none [color-scheme:light]"
          />
          <span className="text-muted-foreground/40">→</span>
          <input
            type="date"
            aria-label="To date"
            min={current.from || undefined}
            value={current.to ?? ""}
            onChange={(e) => apply({ to: e.target.value })}
            className="w-[112px] bg-transparent text-[12px] text-foreground outline-none [color-scheme:light]"
          />
        </div>
      </div>
    </div>
  );
}
