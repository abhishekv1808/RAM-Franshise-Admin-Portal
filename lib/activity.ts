import {
  Route,
  ArrowRightLeft,
  ArrowLeftRight,
  Building2,
  Pencil,
  Ban,
  ShieldCheck,
  IndianRupee,
  BadgeCheck,
  Undo2,
  Wallet,
  Activity,
  Trash2,
  type LucideIcon,
} from "lucide-react";

import { formatINR } from "./format";

// Action groups for the activity-type filter.
export const ACTION_GROUPS: Record<string, string[]> = {
  lead: ["lead_routed", "status_changed", "lead_reassigned"],
  payment: ["payment_recorded", "payment_verified", "payment_cancelled", "payment_refunded"],
  franchise: [
    "franchise_created",
    "franchise_updated",
    "franchise_suspended",
    "franchise_reactivated",
    "franchise_deleted",
  ],
  commission: ["commission_settled"],
};

export const ACTIVITY_TYPES = [
  { key: "lead", label: "Leads" },
  { key: "payment", label: "Payments" },
  { key: "franchise", label: "Franchises" },
  { key: "commission", label: "Commission" },
];

export function actionsForGroup(group: string | undefined | null): string[] | null {
  if (!group) return null;
  return ACTION_GROUPS[group] ?? null;
}

/**
 * Visual tone for an event's icon tile. Destructive events (suspension,
 * cancellation, refund) break out of their group so they read as exceptions.
 */
export type ActivityTone = "lead" | "payment" | "franchise" | "commission" | "alert" | "neutral";

const ALERT_ACTIONS = new Set([
  "franchise_suspended",
  "franchise_deleted",
  "payment_cancelled",
  "payment_refunded",
]);

export function toneForAction(action: string): ActivityTone {
  if (ALERT_ACTIONS.has(action)) return "alert";
  for (const [group, actions] of Object.entries(ACTION_GROUPS)) {
    if (actions.includes(action)) return group as ActivityTone;
  }
  return "neutral";
}

/** Icon-tile classes per tone — shared by the activity page and dashboard feed. */
export const TONE_STYLES: Record<ActivityTone, string> = {
  lead: "bg-brand-navy/[0.07] text-brand-navy ring-brand-navy/[0.06]",
  payment: "bg-emerald-500/10 text-emerald-600 ring-emerald-500/[0.08]",
  franchise: "bg-violet-500/10 text-violet-600 ring-violet-500/[0.08]",
  commission: "bg-brand-gold/15 text-amber-700 ring-brand-gold/20",
  alert: "bg-rose-500/10 text-rose-600 ring-rose-500/[0.08]",
  neutral: "bg-muted text-muted-foreground ring-border/40",
};

export type ActivityRecord = {
  id: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
  franchise_code: string | null;
  actor_name: string | null;
};

const cap = (s: unknown) => String(s ?? "").replace(/_/g, " ");

// Humanized description + icon. `paymentAmount` is looked up for payment events
// whose log details don't carry the amount (verify/cancel).
export function describeActivity(
  a: Pick<ActivityRecord, "action" | "details" | "franchise_code">,
  paymentAmount?: number | null
): { icon: LucideIcon; text: string } {
  const d = a.details ?? {};
  const fc = a.franchise_code ?? "—";
  const inr = (v: unknown) => formatINR(Number(v ?? 0));
  switch (a.action) {
    case "lead_routed":
      return { icon: Route, text: `Lead routed to ${d.franchise_code ?? fc}` };
    case "status_changed":
      return { icon: ArrowRightLeft, text: `Lead moved ${cap(d.from)} → ${cap(d.to)}` };
    case "lead_reassigned":
      return { icon: ArrowLeftRight, text: `Lead reassigned ${d.from_franchise ?? "?"} → ${d.to_franchise ?? "?"}` };
    case "franchise_created":
      return { icon: Building2, text: `Franchise created — ${d.name ?? d.code ?? fc}` };
    case "franchise_updated":
      return { icon: Pencil, text: `Franchise updated — ${fc}` };
    case "franchise_suspended":
      return { icon: Ban, text: `Franchise suspended — ${fc}` };
    case "franchise_reactivated":
      return { icon: ShieldCheck, text: `Franchise reactivated — ${fc}` };
    // Logged against HQ (the franchise row is gone), so the name/code come
    // from the log details rather than the join.
    case "franchise_deleted":
      return {
        icon: Trash2,
        text: `Franchise deleted — ${d.name ?? d.code ?? "—"} moved to Head Office`,
      };
    case "payment_recorded":
      return { icon: IndianRupee, text: `Payment recorded — ${inr(d.amount)}` };
    // The amount lives on the payment row, not the log — callers that didn't
    // look it up get the bare label rather than a misleading ₹0.00.
    case "payment_verified":
      return {
        icon: BadgeCheck,
        text: paymentAmount == null ? "Payment verified" : `Payment verified — ${inr(paymentAmount)}`,
      };
    case "payment_cancelled":
      return {
        icon: Ban,
        text: paymentAmount == null ? "Payment cancelled" : `Payment cancelled — ${inr(paymentAmount)}`,
      };
    case "payment_refunded":
      return { icon: Undo2, text: `Payment refunded — ${inr(d.amount)}` };
    case "commission_settled":
      return { icon: Wallet, text: `Commission settled — ${fc} ${inr(d.amount)}` };
    default:
      return { icon: Activity, text: cap(a.action) };
  }
}
