"use client";

import { Sparkles } from "lucide-react";

import { AssistantPanel } from "@/components/assistant-panel";
import { Drawer } from "@/components/ui/drawer";

/**
 * The Neat AI drawer (`S-00`, P3-T05..T07).
 *
 * Opened from the top bar and available on every page: ask a grounded question, summarise the week
 * or draft an item. Mounted only while open so its state (and any answer) is discarded on close.
 */
export function NeatAiDrawer({
  open,
  onClose,
  defaultProjectId,
  canDraft = false,
}: {
  open: boolean;
  onClose: () => void;
  defaultProjectId?: string | null;
  canDraft?: boolean;
}) {
  if (!open) return null;
  return (
    <Drawer
      title={
        <span className="inline-flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[var(--primary-600)]" aria-hidden />
          Neat AI
        </span>
      }
      label="Neat AI"
      subtitle="Answers only from work you can see, and cites it"
      onClose={onClose}
      widthClass="max-w-lg"
    >
      <AssistantPanel defaultProjectId={defaultProjectId} canDraft={canDraft} />
    </Drawer>
  );
}
