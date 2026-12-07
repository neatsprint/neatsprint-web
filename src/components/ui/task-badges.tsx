import {
  Check,
  Circle,
  CircleDot,
  Eye,
  OctagonAlert,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

export const STATUSES = ["TODO", "IN_PROGRESS", "IN_REVIEW", "BLOCKED", "DONE"] as const;
export const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export const STATUS_LABELS: Record<string, string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  IN_REVIEW: "In review",
  BLOCKED: "Blocked",
  DONE: "Done",
};

/**
 * One source of truth for status colour and icon (UI_UX_DESIGN.md §2.2: status is always
 * an icon plus a label, never colour alone). The token pairs swap fg/bg in dark mode.
 */
const STATUS_STYLES: Record<string, { className: string; icon: LucideIcon }> = {
  TODO: { className: "bg-[var(--status-todo)] text-[var(--status-todo-fg)]", icon: Circle },
  IN_PROGRESS: {
    className: "bg-[var(--status-in-progress)] text-[var(--status-in-progress-fg)]",
    icon: CircleDot,
  },
  IN_REVIEW: {
    className: "bg-[var(--status-in-review)] text-[var(--status-in-review-fg)]",
    icon: Eye,
  },
  BLOCKED: {
    className: "bg-[var(--status-blocked)] text-[var(--status-blocked-fg)]",
    icon: OctagonAlert,
  },
  DONE: { className: "bg-[var(--status-done)] text-[var(--status-done-fg)]", icon: Check },
};

const PRIORITY_STYLES: Record<string, string> = {
  LOW: "bg-[var(--priority-low)] text-[var(--priority-low-fg)]",
  MEDIUM: "bg-[var(--priority-medium)] text-[var(--priority-medium-fg)]",
  HIGH: "bg-[var(--priority-high)] text-[var(--priority-high-fg)]",
  URGENT: "bg-[var(--priority-urgent)] text-[var(--priority-urgent-fg)]",
};

const FALLBACK_STYLE = "bg-[var(--bg-subtle)] text-[var(--text-secondary)]";
const BADGE =
  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.04em]";

export function statusClass(status: string): string {
  return STATUS_STYLES[status]?.className ?? FALLBACK_STYLE;
}

export function priorityClass(priority: string): string {
  return PRIORITY_STYLES[priority] ?? FALLBACK_STYLE;
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const Icon = STATUS_STYLES[status]?.icon;
  return (
    <span className={cn(BADGE, statusClass(status), className)}>
      {Icon ? <Icon aria-hidden="true" size={11} className="shrink-0" /> : null}
      {statusLabel(status)}
    </span>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: string;
  className?: string;
}) {
  return <span className={cn(BADGE, priorityClass(priority), className)}>{priority}</span>;
}
