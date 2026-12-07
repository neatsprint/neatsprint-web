"use client";

import Link from "next/link";
import { useState } from "react";

import { StatusBadge } from "@/components/ui/task-badges";

export type AssignedItem = {
  id: string;
  key: string;
  title: string;
  status: string;
  project_id: string;
};

const DEFAULT_VISIBLE = 5;

export function AssignedItems({ items }: { items: AssignedItem[] }) {
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) {
    return (
      <p className="mt-3 text-[12px] text-[var(--text-tertiary)]">No active-sprint items.</p>
    );
  }

  const visible = expanded ? items : items.slice(0, DEFAULT_VISIBLE);
  const hidden = items.length - DEFAULT_VISIBLE;

  return (
    <div className="mt-3">
      <ul className="space-y-1 text-[12px]">
        {visible.map((item) => (
          <li key={item.id}>
            <Link
              href={`/projects/${item.project_id}/board`}
              className="flex items-center gap-2 rounded-[var(--radius-sm)] px-1 py-0.5 hover:bg-[var(--bg-subtle)]"
            >
              <span className="mono shrink-0 text-[var(--text-tertiary)]">{item.key}</span>
              <span className="min-w-0 flex-1 truncate">{item.title}</span>
              <StatusBadge status={item.status} />
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-2 text-[12px] font-medium text-[var(--primary-700)] hover:underline"
        >
          {expanded ? "Show less" : `More… (${hidden})`}
        </button>
      ) : null}
    </div>
  );
}
