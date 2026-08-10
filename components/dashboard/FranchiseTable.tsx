"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, RefreshCw, ArrowRight, ArrowUpRight, AlertCircle, X } from "lucide-react";

import { setFranchiseStatus } from "@/app/dashboard/franchises/actions";
import type { FranchiseStatus } from "@/app/dashboard/franchises/schema";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type FranchiseRow = {
  id: string;
  name: string | null;
  code: string | null;
  city: string | null;
  status: string;
  total: number;
  conversion: number;
};

const HQ_CODE = "HQ";

/**
 * Franchise List table — mirrors the reference "Product List" card:
 * count header, live search box, refresh button, and a styled table whose
 * last column carries a live suspend/reactivate switch.
 */
export function FranchiseTable({ rows }: { rows: FranchiseRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pending, startTransition] = useTransition();

  // Optimistic status per franchise: the switch flips instantly, then the
  // server value takes over once the refreshed rows arrive (see the effect).
  const [overrides, setOverrides] = useState<Record<string, FranchiseStatus>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Suspending blocks the franchise admin's sign-in, so it is confirmed first.
  const [confirming, setConfirming] = useState<FranchiseRow | null>(null);

  useEffect(() => {
    setOverrides((prev) => {
      const settled = rows.filter((r) => prev[r.id] === r.status);
      if (settled.length === 0) return prev;
      const next = { ...prev };
      for (const r of settled) delete next[r.id];
      return next;
    });
  }, [rows]);

  async function applyStatus(row: FranchiseRow, next: FranchiseStatus) {
    setBusyId(row.id);
    setError(null);
    setOverrides((prev) => ({ ...prev, [row.id]: next }));

    const res = await setFranchiseStatus(row.id, next);

    setBusyId(null);
    if (res.ok) {
      setConfirming(null);
      startTransition(() => router.refresh());
      return;
    }
    // Roll the switch back to where it was and surface the reason.
    setOverrides((prev) => {
      const revert = { ...prev };
      delete revert[row.id];
      return revert;
    });
    setError(res.error);
  }

  function onToggle(row: FranchiseRow, active: boolean) {
    if (active) setConfirming(row);
    else void applyStatus(row, "active");
  }

  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        (r) =>
          r.name?.toLowerCase().includes(q) ||
          r.code?.toLowerCase().includes(q) ||
          r.city?.toLowerCase().includes(q),
      )
    : rows;
  const shown = filtered.slice(0, 6);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border/40 bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      {/* Header: title + count */}
      <div className="flex items-center justify-between px-6 pt-5">
        <div>
          <p className="font-heading text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground/60">
            Franchise List
          </p>
          <div className="mt-1 flex items-end gap-2">
            <span className="font-heading text-2xl font-extrabold leading-none text-foreground">
              {rows.length}
            </span>
            <span className="mb-0.5 text-[12px] font-medium text-muted-foreground/60">franchises</span>
          </div>
        </div>
        <Link
          href="/dashboard/franchises"
          className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:text-brand-navy"
        >
          View all
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {/* Search + refresh */}
      <div className="flex items-center gap-2.5 px-6 py-4">
        <label className="flex flex-1 items-center gap-2.5 rounded-xl border border-border/50 bg-muted/30 px-3.5 py-2 transition-all duration-200 focus-within:border-brand-navy/20 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(27,58,107,0.06)]">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground/50" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="text"
            placeholder="Search franchises…"
            className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground/40"
          />
        </label>
        <button
          onClick={() => startTransition(() => router.refresh())}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-border/50 bg-white px-3.5 py-2 text-[13px] font-semibold text-muted-foreground shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-all duration-150 hover:border-border hover:text-foreground"
        >
          <RefreshCw className={cn("h-4 w-4", pending && "animate-spin")} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
      </div>

      {error && (
        <div className="mx-6 mb-3 flex items-start gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-2.5 text-[12px] text-destructive">
          <AlertCircle className="mt-px h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="shrink-0 rounded-md p-0.5 transition-colors hover:bg-destructive/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Table */}
      <div className="flex-1 px-1">
        <Table>
          <TableHeader>
            <TableRow className="border-b border-border/20 hover:bg-transparent">
              <TableHead className="pl-5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">Franchise</TableHead>
              <TableHead className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">City</TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">Leads</TableHead>
              <TableHead className="text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">Conv.</TableHead>
              <TableHead className="pr-5 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground/60">Active</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="py-10 text-center text-[13px] text-muted-foreground/50">
                  No franchises match “{query}”.
                </TableCell>
              </TableRow>
            ) : (
              shown.map((f) => {
                const status = overrides[f.id] ?? f.status;
                const active = status === "active";
                const isHQ = f.code === HQ_CODE;
                const busy = busyId === f.id;
                return (
                  <TableRow key={f.id} className="border-b border-border/10 transition-colors hover:bg-muted/20">
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-navy/10 to-brand-navy/[0.03] text-[11px] font-bold text-brand-navy ring-1 ring-brand-navy/[0.06]">
                          {f.name?.charAt(0) ?? "F"}
                        </span>
                        <div className="min-w-0">
                          <span className="block truncate text-[13px] font-semibold text-foreground">{f.name}</span>
                          <span className="block font-mono text-[10px] tracking-wide text-muted-foreground/50">{f.code}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[13px] text-muted-foreground">{f.city ?? "—"}</TableCell>
                    <TableCell className="text-right text-[13px] font-semibold tabular-nums">{f.total}</TableCell>
                    <TableCell className="text-right">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 text-[13px] font-medium tabular-nums",
                          f.conversion > 30 ? "text-emerald-600" : f.conversion > 0 ? "text-amber-600" : "text-muted-foreground/50",
                        )}
                      >
                        {f.conversion > 0 && <ArrowUpRight className="h-3 w-3" />}
                        {f.conversion}%
                      </span>
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex justify-end">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          aria-label={`${active ? "Suspend" : "Reactivate"} ${f.name ?? "franchise"}`}
                          disabled={isHQ || busy}
                          onClick={() => onToggle(f, active)}
                          title={
                            isHQ
                              ? "Head Office can't be suspended — it's the unassigned-lead pool."
                              : active
                                ? "Active — click to suspend"
                                : `${status} — click to reactivate`
                          }
                          className={cn(
                            "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200",
                            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy/30 focus-visible:ring-offset-2",
                            active ? "bg-emerald-500" : "bg-slate-200",
                            isHQ
                              ? "cursor-not-allowed opacity-50"
                              : busy
                                ? "cursor-wait opacity-60"
                                : "cursor-pointer hover:brightness-95",
                          )}
                        >
                          <span
                            className={cn(
                              "inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200",
                              active ? "translate-x-[18px]" : "translate-x-0.5",
                            )}
                          />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {filtered.length > 6 && (
        <div className="flex justify-center border-t border-border/20 py-3">
          <Link
            href="/dashboard/franchises"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground/60 transition-colors hover:text-brand-navy"
          >
            Show all {rows.length} franchises
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}

      <ConfirmDialog
        open={confirming !== null}
        title="Suspend this franchise?"
        description={
          confirming ? (
            <>
              <span className="font-medium text-foreground">{confirming.name}</span> ({confirming.code})
              will be blocked from signing in. All leads and payments are retained, and you can
              reactivate at any time.
            </>
          ) : undefined
        }
        confirmLabel="Suspend access"
        tone="danger"
        busy={busyId !== null}
        error={error}
        onConfirm={() => confirming && void applyStatus(confirming, "suspended")}
        onCancel={() => {
          setConfirming(null);
          setError(null);
        }}
      />
    </div>
  );
}
