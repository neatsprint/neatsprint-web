"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Pencil, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineAlert } from "@/components/ui/inline-alert";
import { PriorityBadge } from "@/components/ui/task-badges";
import { useToast } from "@/components/ui/toast";
import { formatDate, parseDay } from "@/lib/dates";

type Item = {
  id: string;
  key: string;
  title: string;
  status: string;
  estimate_points: number | null;
  priority: string;
};

type Sprint = {
  id: string;
  name: string;
  state: string;
  goal?: string | null;
  start_date?: string | null;
  end_date?: string | null;
};

export function PlanningClient({
  projectId,
  sprint,
  sprints,
  backlog,
  sprintItems,
  canManage,
}: {
  projectId: string;
  sprint: Sprint | null;
  sprints: Sprint[];
  backlog: Item[];
  sprintItems: Item[];
  canManage: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [editingSprint, setEditingSprint] = useState(false);
  const [editName, setEditName] = useState("");
  const [editGoal, setEditGoal] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");

  async function call(key: string, url: string, init: RequestInit, message?: string) {
    setPending(key);
    setError(null);
    const response = await fetch(url, init).catch(() => null);
    if (!response || !response.ok) {
      const body = response ? await response.json().catch(() => ({})) : {};
      setError(body.detail ?? "That change could not be saved.");
      setPending(null);
      return false;
    }
    setPending(null);
    if (message) toast.success(message);
    router.refresh();
    return true;
  }

  async function createSprint(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError("Give the sprint a name.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setFormError("The end date must be on or after the start date.");
      return;
    }
    const ok = await call(
      "create",
      "/api/session/sprints",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          name: name.trim(),
          goal: goal.trim() || null,
          start_date: startDate || null,
          end_date: endDate || null,
        }),
      },
      "Sprint created",
    );
    if (ok) {
      setName("");
      setGoal("");
      setStartDate("");
      setEndDate("");
    }
  }

  if (!sprint) {
    return (
      <div className="max-w-2xl rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-6">
        <h2 className="text-base font-semibold">Plan a sprint</h2>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
          Create a sprint with a goal and dates, add items, then start it when the scope is
          committed.
        </p>
        <form onSubmit={createSprint} className="mt-4 space-y-3">
          <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
            Sprint name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Sprint 1"
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
            />
          </label>
          <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
            Goal
            <textarea
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="Ship a stable sign-in flow for every workspace."
              className="mt-1 w-full rounded-[var(--radius-md)] border px-3 py-2 text-[13px]"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
              Start date
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
              />
            </label>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
              End date
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
              />
            </label>
          </div>
          {formError ? (
            <p role="alert" className="text-[13px] text-[var(--danger-600)]">
              {formError}
            </p>
          ) : null}
          <Button type="submit" disabled={!canManage || pending === "create"}>
            {pending === "create" ? <Loader2 size={16} className="animate-spin" /> : null}
            Create sprint
          </Button>
          {!canManage ? (
            <p className="text-[12px] text-[var(--text-tertiary)]">
              Only planners can create sprints.
            </p>
          ) : null}
        </form>
        {error ? <InlineAlert>{error}</InlineAlert> : null}
      </div>
    );
  }

  const currentSprint = sprint;

  function openSprintEditor() {
    setEditName(currentSprint.name);
    setEditGoal(currentSprint.goal ?? "");
    setEditStart(currentSprint.start_date ?? "");
    setEditEnd(currentSprint.end_date ?? "");
    setFormError(null);
    setEditingSprint(true);
  }

  async function saveSprint(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!editName.trim()) {
      setFormError("Give the sprint a name.");
      return;
    }
    if (editStart && editEnd && editEnd < editStart) {
      setFormError("The end date must be on or after the start date.");
      return;
    }
    const ok = await call(
      "edit-sprint",
      `/api/session/sprints/${currentSprint.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName.trim(),
          goal: editGoal.trim() || null,
          start_date: editStart || null,
          end_date: editEnd || null,
        }),
      },
      "Sprint updated",
    );
    if (ok) setEditingSprint(false);
  }

  const committed = sprintItems.reduce((sum, item) => sum + (item.estimate_points ?? 0), 0);

  return (
    <div>
      {error ? <InlineAlert>{error}</InlineAlert> : null}

      <div className="mb-4 rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold">{sprint.name}</h2>
              <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                {sprint.state}
              </span>
              {sprints.length > 1 ? (
                <select
                  aria-label="Switch sprint"
                  value={sprint.id}
                  onChange={(event) =>
                    router.push(`/projects/${projectId}/planning?sprint=${event.target.value}`)
                  }
                  className="h-8 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[12px]"
                >
                  {sprints.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                      {entry.state === "ACTIVE"
                        ? " · active"
                        : entry.state === "COMPLETED"
                          ? " · completed"
                          : ""}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
            <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
              {sprint.start_date && sprint.end_date
                ? `${formatDate(parseDay(sprint.start_date))} – ${formatDate(parseDay(sprint.end_date))} · `
                : ""}
              {sprintItems.length} items · {committed} points committed
            </p>
            {sprint.goal ? (
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                <span className="font-medium">Goal:</span> {sprint.goal}
              </p>
            ) : null}
          </div>
          <div className="flex gap-2">
            {canManage ? (
              <Button variant="secondary" onClick={openSprintEditor}>
                <Pencil size={16} />
                Edit sprint
              </Button>
            ) : null}
            {sprint.state === "PLANNED" && canManage ? (
              <Button
                onClick={() =>
                  void call(
                    "start",
                    `/api/session/sprints/${sprint.id}/start`,
                    { method: "POST", body: "{}" },
                    "Sprint started",
                  )
                }
                disabled={sprintItems.length === 0 || pending === "start"}
              >
                {pending === "start" ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Play size={16} />
                )}
                Start sprint
              </Button>
            ) : null}
            {sprint.state === "ACTIVE" && canManage ? (
              <Button
                variant="secondary"
                onClick={() => setConfirmComplete(true)}
                disabled={pending === "complete"}
              >
                {pending === "complete" ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={16} />
                )}
                Complete sprint
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {editingSprint ? (
        <form
          onSubmit={saveSprint}
          className="mb-4 rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] p-4"
        >
          <h3 className="text-[13px] font-semibold">Edit sprint</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] sm:col-span-2">
              Sprint name
              <input
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
              />
            </label>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)] sm:col-span-2">
              Goal
              <textarea
                value={editGoal}
                onChange={(event) => setEditGoal(event.target.value)}
                rows={2}
                maxLength={2000}
                className="mt-1 w-full rounded-[var(--radius-md)] border px-3 py-2 text-[13px]"
              />
            </label>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
              Start date
              <input
                type="date"
                value={editStart}
                onChange={(event) => setEditStart(event.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
              />
            </label>
            <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
              End date
              <input
                type="date"
                value={editEnd}
                onChange={(event) => setEditEnd(event.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
              />
            </label>
          </div>
          {formError ? (
            <p role="alert" className="mt-2 text-[13px] text-[var(--danger-600)]">
              {formError}
            </p>
          ) : null}
          <div className="mt-3 flex gap-2">
            <Button type="submit" disabled={pending === "edit-sprint"}>
              {pending === "edit-sprint" ? (
                <Loader2 size={16} className="animate-spin" />
              ) : null}
              Save changes
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditingSprint(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)]">
          <header className="border-b px-4 py-3">
            <h3 className="text-[13px] font-semibold">Backlog</h3>
          </header>
          <ul className="divide-y">
            {backlog.map((item) => (
              <li key={item.id} className="flex items-center gap-2 px-4 py-2">
                <span className="mono text-[11px] text-[var(--text-tertiary)]">{item.key}</span>
                <span className="flex-1 text-[13px]">{item.title}</span>
                <PriorityBadge priority={item.priority} />
                <span className="text-[11px] text-[var(--text-tertiary)]">
                  {item.estimate_points ?? "—"} pts
                </span>
                {canManage ? (
                  <button
                    type="button"
                    aria-label="Add to sprint"
                    disabled={pending === item.id}
                    onClick={() =>
                      call(item.id, `/api/session/sprints/${sprint.id}/items`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ item_ids: [item.id] }),
                      })
                    }
                    className="rounded-[var(--radius-sm)] p-1 text-[var(--primary-600)] hover:bg-[var(--bg-subtle)]"
                  >
                    <ArrowRight size={15} />
                  </button>
                ) : null}
              </li>
            ))}
            {backlog.length === 0 ? (
              <li>
                <EmptyState
                  compact
                  className="border-0"
                  title="Nothing left in the backlog"
                  description="Every open item is already in the sprint."
                />
              </li>
            ) : null}
          </ul>
        </section>

        <section className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)]">
          <header className="border-b px-4 py-3">
            <h3 className="text-[13px] font-semibold">Sprint scope</h3>
          </header>
          <ul className="divide-y">
            {sprintItems.map((item) => (
              <li key={item.id} className="flex items-center gap-2 px-4 py-2">
                <span className="mono text-[11px] text-[var(--text-tertiary)]">{item.key}</span>
                <span className="flex-1 text-[13px]">{item.title}</span>
                <PriorityBadge priority={item.priority} />
                <span className="text-[11px] text-[var(--text-tertiary)]">
                  {item.estimate_points ?? "—"} pts
                </span>
                {canManage && sprint.state === "PLANNED" ? (
                  <button
                    type="button"
                    aria-label="Remove from sprint"
                    disabled={pending === item.id}
                    onClick={() =>
                      call(item.id, `/api/session/sprints/${sprint.id}/items?item_id=${item.id}`, {
                        method: "DELETE",
                      })
                    }
                    className="rounded-[var(--radius-sm)] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <ArrowLeft size={15} />
                  </button>
                ) : null}
              </li>
            ))}
            {sprintItems.length === 0 ? (
              <li>
                <EmptyState
                  compact
                  className="border-0"
                  title="No sprint items yet"
                  description="Add items from the backlog to commit scope."
                />
              </li>
            ) : null}
          </ul>
        </section>
      </div>

      {confirmComplete ? (
        <ConfirmDialog
          title={`Complete “${sprint.name}”?`}
          body="Unfinished items return to the backlog. The sprint and its history are kept for velocity and burndown."
          confirmLabel="Complete sprint"
          pending={pending === "complete"}
          onCancel={() => setConfirmComplete(false)}
          onConfirm={() => {
            setConfirmComplete(false);
            void call(
              "complete",
              `/api/session/sprints/${sprint.id}/complete`,
              { method: "POST", body: "{}" },
              "Sprint completed",
            );
          }}
        />
      ) : null}
    </div>
  );
}
