"use client";

import { ChevronDown, ShieldCheck } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Sidebar privacy card. The chevron control opens the screenshot-privacy sentence in a tooltip
 * pop-up; clicking the control again, clicking outside or pressing Escape closes it
 * (UI_UX_DESIGN.md §4).
 */
export function PrivacyNote() {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={containerRef}
      className="relative m-3 rounded-[var(--radius-lg)] border bg-[var(--bg-subtle)] p-3"
    >
      <p className="flex items-center gap-2 text-[13px] font-medium">
        <ShieldCheck
          aria-hidden="true"
          size={16}
          className="shrink-0 text-[var(--success-600)]"
        />
        Your privacy
        <button
          type="button"
          aria-label={open ? "Hide privacy details" : "Show privacy details"}
          aria-expanded={open}
          aria-controls={tooltipId}
          onClick={() => setOpen((value) => !value)}
          className="inline-flex size-5 shrink-0 items-center justify-center rounded-full border bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--primary-100)] hover:text-[var(--primary-700)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-600)]"
        >
          <ChevronDown
            aria-hidden="true"
            size={13}
            className={cn("transition-transform", open && "rotate-180")}
          />
        </button>
      </p>
      {open ? (
        <span
          id={tooltipId}
          role="tooltip"
          className="absolute inset-x-0 bottom-full z-50 mb-2 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] p-2.5 text-[12px] font-normal leading-snug text-[var(--text-secondary)] shadow-[var(--shadow-e2)]"
        >
          Screenshots pause when your timer stops. Review and delete them anytime within the
          window.
        </span>
      ) : null}
    </div>
  );
}
