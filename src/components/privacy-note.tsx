"use client";

import { Info, ShieldCheck } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Sidebar privacy card. The sentence that used to sit under the heading is now an info tooltip,
 * available on hover and on keyboard focus (UI_UX_DESIGN.md §4).
 */
export function PrivacyNote() {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);

  return (
    <div className="m-3 rounded-[var(--radius-lg)] border bg-[var(--bg-subtle)] p-3">
      <p className="flex items-center gap-2 text-[13px] font-medium">
        <ShieldCheck
          aria-hidden="true"
          size={16}
          className="shrink-0 text-[var(--success-600)]"
        />
        Privacy is on your side
        <span className="group relative inline-flex">
          <button
            type="button"
            aria-label="How screenshot privacy works"
            aria-describedby={tooltipId}
            onClick={() => setOpen((value) => !value)}
            onBlur={() => setOpen(false)}
            className="inline-flex rounded-full p-0.5 text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-600)]"
          >
            <Info aria-hidden="true" size={14} />
          </button>
          <span
            id={tooltipId}
            role="tooltip"
            className={cn(
              "pointer-events-none absolute bottom-full left-0 z-50 mb-2 w-60 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] p-2.5 text-[12px] font-normal leading-snug text-[var(--text-secondary)] opacity-0 shadow-[var(--shadow-e2)] transition-opacity",
              "group-hover:opacity-100 group-focus-within:opacity-100",
              open && "opacity-100",
            )}
          >
            Screenshots pause when your timer stops. Review and delete them anytime within the
            window.
          </span>
        </span>
      </p>
    </div>
  );
}
