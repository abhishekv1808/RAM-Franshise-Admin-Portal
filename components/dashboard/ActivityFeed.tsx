import { Inbox } from "lucide-react";

import { describeActivity, toneForAction, TONE_STYLES } from "@/lib/activity";
import { cn } from "@/lib/utils";

export type ActivityRow = {
  id: string;
  action: string;
  details: Record<string, unknown> | null;
  created_at: string;
  franchise_code: string | null;
};

function timeSince(iso: string) {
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

export function ActivityFeed({ rows }: { rows: ActivityRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-muted/50 text-muted-foreground/50">
          <Inbox className="h-5 w-5" />
        </span>
        <p className="text-[13px] text-muted-foreground/60">
          No activity yet — events appear here as leads and payments come in.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-0.5 lg:grid-cols-2 lg:gap-x-4">
      {rows.map((a) => {
        // The dashboard query doesn't join payments, so amounts stay unresolved
        // and describeActivity renders the bare label.
        const { icon: Icon, text } = describeActivity(a);
        const tone = toneForAction(a.action);
        return (
          <li
            key={a.id}
            className="flex items-center gap-3 rounded-[var(--radius-button)] px-3 py-2.5 transition-colors duration-[var(--transition-fast)] hover:bg-muted/40"
          >
            <span
              className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-icon)] ring-1",
                TONE_STYLES[tone],
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] text-foreground">{text}</span>
            {a.franchise_code && (
              <span className="hidden shrink-0 rounded-md bg-brand-navy/[0.07] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-navy sm:inline-block">
                {a.franchise_code}
              </span>
            )}
            <span
              className="shrink-0 text-[11px] tabular-nums text-muted-foreground/60"
              title={new Date(a.created_at).toLocaleString("en-IN")}
            >
              {timeSince(a.created_at)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
