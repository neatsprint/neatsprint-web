"use client";

import { useState } from "react";

import { ItemDrawer, type DrawerItem } from "@/components/item-drawer";
import { KanbanColumn } from "@/components/ui/kanban-column";
import { PriorityBadge, statusLabel } from "@/components/ui/task-badges";
import { useToast } from "@/components/ui/toast";
import { UserPill } from "@/components/ui/user-pill";
import { cn } from "@/lib/utils";

export type BoardItem = {
  id: string;
  key: string;
  type: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  estimate_points: number | null;
  assignee_id: string | null;
  sprint_id: string | null;
  due_date?: string | null;
};

type Column = { status: string; items: BoardItem[] };
type User = { id: string; full_name: string };
type Sprint = { id: string; name: string; state: string };

export function BoardClient({
  initialColumns,
  users,
  sprints,
  canEdit,
  canTransition,
  canComment,
  currentUserId,
  canModerate,
}: {
  initialColumns: Column[];
  users: User[];
  sprints: Sprint[];
  canEdit: boolean;
  canTransition: boolean;
  canComment: boolean;
  currentUserId: string;
  canModerate: boolean;
}) {
  const toast = useToast();
  const [columns, setColumns] = useState(initialColumns);
  const [dragging, setDragging] = useState<string | null>(null);
  const [selected, setSelected] = useState<BoardItem | null>(null);

  const userMap = new Map(users.map((user) => [user.id, user.full_name]));

  function assigneeName(userId: string | null): string | null {
    if (!userId) return null;
    return userMap.get(userId) ?? "Unknown user";
  }

  function findItem(itemId: string): { item: BoardItem; status: string } | null {
    for (const column of columns) {
      const item = column.items.find((candidate) => candidate.id === itemId);
      if (item) return { item, status: column.status };
    }
    return null;
  }

  async function move(itemId: string, targetStatus: string) {
    const found = findItem(itemId);
    if (!found || found.status === targetStatus) return;
    const previous = columns;
    setColumns((current) =>
      current.map((column) => {
        if (column.status === found.status) {
          return { ...column, items: column.items.filter((item) => item.id !== itemId) };
        }
        if (column.status === targetStatus) {
          return {
            ...column,
            items: [...column.items, { ...found.item, status: targetStatus }],
          };
        }
        return column;
      }),
    );
    setSelected((current) =>
      current && current.id === itemId ? { ...current, status: targetStatus } : current,
    );

    const response = await fetch(`/api/session/items/${itemId}/transition`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: targetStatus }),
    }).catch(() => null);
    if (!response || !response.ok) {
      const body = response ? await response.json().catch(() => ({})) : {};
      setColumns(previous);
      setSelected((current) =>
        current && current.id === itemId ? { ...current, status: found.status } : current,
      );
      toast.error("Move not saved", body.detail ?? "That move is not allowed.");
    }
  }

  function applyItemChange(patch: Partial<DrawerItem>) {
    if (!selected) return;
    setSelected({ ...selected, ...patch });
    setColumns((current) =>
      current.map((column) => ({
        ...column,
        items: column.items.map((item) =>
          item.id === selected.id ? { ...item, ...patch } : item,
        ),
      })),
    );
  }

  return (
    <div>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {columns.map((column) => (
          <KanbanColumn
            key={column.status}
            label={statusLabel(column.status)}
            count={column.items.length}
            emptyLabel="Drop items here"
            onDragOver={(event) => {
              if (canTransition) event.preventDefault();
            }}
            onDrop={(event) => {
              event.preventDefault();
              const itemId = event.dataTransfer.getData("text/plain") || dragging;
              if (itemId) void move(itemId, column.status);
              setDragging(null);
            }}
          >
            {column.items.map((item) => (
              <article
                key={item.id}
                role="button"
                tabIndex={0}
                aria-label={`${item.key} · ${item.title}`}
                aria-keyshortcuts="Enter Space Control+ArrowLeft Control+ArrowRight"
                draggable={canTransition}
                onDragStart={(event) => {
                  event.dataTransfer.setData("text/plain", item.id);
                  setDragging(item.id);
                }}
                onClick={() => setSelected(item)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelected(item);
                    return;
                  }
                  if (!canTransition) return;
                  if (!(event.ctrlKey || event.metaKey)) return;
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  const index = columns.findIndex((column) => column.status === item.status);
                  const target = columns[index + (event.key === "ArrowRight" ? 1 : -1)];
                  if (!target) return;
                  event.preventDefault();
                  void move(item.id, target.status);
                }}
                className={cn(
                  "cursor-pointer rounded-[var(--radius-md)] border bg-[var(--bg-surface)] p-3 shadow-[var(--shadow-e1)]",
                  dragging === item.id && "opacity-50",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="mono text-[11px] text-[var(--text-tertiary)]">
                    {item.key}
                  </span>
                  <PriorityBadge priority={item.priority} />
                </div>
                <p className="mt-1 text-[13px] font-medium leading-snug">{item.title}</p>
                <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--text-tertiary)]">
                  <UserPill name={assigneeName(item.assignee_id)} />
                  <span className="shrink-0">{item.estimate_points ?? "—"} pts</span>
                </div>
              </article>
            ))}
          </KanbanColumn>
        ))}
      </div>

      {selected ? (
        <ItemDrawer
          item={selected}
          users={users}
          sprints={sprints}
          canEdit={canEdit}
          canTransition={canTransition}
          canComment={canComment}
          currentUserId={currentUserId}
          canModerate={canModerate}
          onClose={() => setSelected(null)}
          onItemChange={applyItemChange}
          onTransition={(status) => void move(selected.id, status)}
        />
      ) : null}
    </div>
  );
}
