"use client";

import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Drawer } from "@/components/ui/drawer";
import { InlineAlert } from "@/components/ui/inline-alert";
import {
  PRIORITIES,
  PriorityBadge,
  StatusBadge,
  statusLabel,
} from "@/components/ui/task-badges";
import { useToast } from "@/components/ui/toast";
import { UserPill } from "@/components/ui/user-pill";
import { formatDateTime, formatTime } from "@/lib/dates";
import { cn, formatDuration } from "@/lib/utils";

export type DrawerItem = {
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

type User = { id: string; full_name: string };
type Sprint = { id: string; name: string; state: string };
type Comment = {
  id: string;
  item_id?: string;
  author_id: string;
  body: string;
  created_at: string;
  edited_at: string | null;
};
type Attachment = { id: string; file_name: string; content_type: string; size_bytes: number };
type HistoryRow = {
  id: string;
  actor_id: string | null;
  field: string;
  from_value: string | null;
  to_value: string | null;
  created_at: string;
};
type TimeRow = {
  id: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  idle_seconds: number;
  idle_note: string | null;
  comment: string | null;
};
type Link = {
  id: string;
  kind: "COMMIT" | "PR";
  external_id: string;
  title: string;
  url: string;
  state: string;
  author: string | null;
  created_at: string;
};

const LINK_STATE_CLASSES: Record<string, string> = {
  MERGED: "bg-[var(--status-done)] text-[var(--status-done-fg)]",
  OPEN: "bg-[var(--status-in-progress)] text-[var(--status-in-progress-fg)]",
  CLOSED: "bg-[var(--status-blocked)] text-[var(--status-blocked-fg)]",
  COMMIT: "bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
};

export const TRANSITIONS: Record<string, string[]> = {
  TODO: ["IN_PROGRESS", "BLOCKED"],
  IN_PROGRESS: ["IN_REVIEW", "DONE", "BLOCKED"],
  IN_REVIEW: ["DONE", "IN_PROGRESS", "BLOCKED"],
  BLOCKED: ["TODO", "IN_PROGRESS"],
  DONE: ["IN_PROGRESS"],
};

const CONTROL =
  "h-9 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-2 text-[13px]";
const TABS = ["details", "comments", "attachments", "links", "history", "time"] as const;
type Tab = (typeof TABS)[number];

const TAB_LABELS: Record<Tab, string> = {
  details: "Details",
  comments: "Comments",
  attachments: "Attachments",
  links: "Links",
  history: "History",
  time: "Time",
};

export function ItemDrawer({
  item,
  users,
  sprints,
  canEdit,
  canTransition,
  canComment,
  currentUserId,
  canModerate,
  onClose,
  onItemChange,
  onTransition,
}: {
  item: DrawerItem;
  users: User[];
  sprints: Sprint[];
  canEdit: boolean;
  canTransition: boolean;
  canComment: boolean;
  currentUserId: string;
  canModerate: boolean;
  onClose: () => void;
  onItemChange: (patch: Partial<DrawerItem>) => void;
  onTransition: (status: string) => void;
}) {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("details");
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description ?? "");
  const [estimate, setEstimate] = useState(item.estimate_points?.toString() ?? "");
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [attachments, setAttachments] = useState<Attachment[] | null>(null);
  const [history, setHistory] = useState<HistoryRow[] | null>(null);
  const [time, setTime] = useState<TimeRow[] | null>(null);
  const [links, setLinks] = useState<Link[] | null>(null);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState("");
  const [deleting, setDeleting] = useState<Comment | null>(null);

  const userMap = new Map(users.map((user) => [user.id, user.full_name]));

  useEffect(() => {
    setTitle(item.title);
    setDescription(item.description ?? "");
    setEstimate(item.estimate_points?.toString() ?? "");
  }, [item.id, item.title, item.description, item.estimate_points]);

  const loadComments = useCallback(async () => {
    const response = await fetch(`/api/session/items/${item.id}/comments`).catch(() => null);
    if (response?.ok) {
      const payload = (await response.json()) as { data: Comment[] };
      setComments(payload.data);
    } else {
      setComments([]);
    }
  }, [item.id]);

  const loadAttachments = useCallback(async () => {
    const response = await fetch(`/api/session/items/${item.id}/attachments`).catch(() => null);
    if (response?.ok) {
      const payload = (await response.json()) as { data: Attachment[] };
      setAttachments(payload.data);
    } else {
      setAttachments([]);
    }
  }, [item.id]);

  useEffect(() => {
    void loadComments();
    void loadAttachments();
  }, [loadComments, loadAttachments]);

  useEffect(() => {
    if (tab === "history" && history === null) {
      fetch(`/api/session/items/${item.id}/history`)
        .then((response) => (response.ok ? response.json() : { data: [] }))
        .then((payload: { data: HistoryRow[] }) => setHistory(payload.data))
        .catch(() => setHistory([]));
    }
    if (tab === "time" && time === null) {
      fetch(`/api/session/items/${item.id}/time`)
        .then((response) => (response.ok ? response.json() : { data: [] }))
        .then((payload: { data: TimeRow[] }) => setTime(payload.data))
        .catch(() => setTime([]));
    }
    if (tab === "links" && links === null) {
      fetch(`/api/session/items/${item.id}/links`)
        .then((response) => (response.ok ? response.json() : { data: [] }))
        .then((payload: { data: Link[] }) => setLinks(payload.data))
        .catch(() => setLinks([]));
    }
  }, [tab, history, time, links, item.id]);

  async function update(patch: Partial<DrawerItem>, label: string) {
    const previous: Partial<DrawerItem> = {};
    for (const key of Object.keys(patch) as Array<keyof DrawerItem>) {
      previous[key] = item[key] as never;
    }
    onItemChange(patch);
    const response = await fetch(`/api/session/items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (response?.ok) return true;
    onItemChange(previous);
    const payload = response
      ? ((await response.json().catch(() => ({}))) as { detail?: string })
      : {};
    toast.error(`${label} was not saved`, payload.detail ?? "Check your connection and try again.");
    return false;
  }

  function saveTitle() {
    const next = title.trim();
    if (!next || next === item.title) {
      setTitle(item.title);
      return;
    }
    void update({ title: next }, "Title");
  }

  function saveDescription() {
    const next = description.trim() ? description : null;
    if (next === (item.description ?? null)) return;
    void update({ description: next }, "Description").then((ok) => {
      if (ok) toast.success("Description saved");
    });
  }

  async function addComment(event: React.FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setPending(true);
    setError(null);
    const response = await fetch(`/api/session/items/${item.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    }).catch(() => null);
    if (response?.ok) {
      setBody("");
      await loadComments();
      toast.success("Comment posted");
    } else {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The comment could not be posted.");
    }
    setPending(false);
  }

  async function saveComment(comment: Comment) {
    if (!editingBody.trim()) return;
    setPending(true);
    setError(null);
    const response = await fetch(
      `/api/session/items/${item.id}/comments/${comment.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: editingBody.trim() }),
      },
    ).catch(() => null);
    setPending(false);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The comment could not be saved.");
      return;
    }
    setEditingId(null);
    setEditingBody("");
    await loadComments();
    toast.success("Comment updated");
  }

  async function removeComment(comment: Comment) {
    setPending(true);
    setError(null);
    const response = await fetch(
      `/api/session/items/${item.id}/comments/${comment.id}`,
      { method: "DELETE" },
    ).catch(() => null);
    setPending(false);
    setDeleting(null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The comment could not be deleted.");
      return;
    }
    await loadComments();
    toast.success("Comment deleted");
  }

  async function uploadAttachment(file: File) {
    setUploading(true);
    setError(null);
    const presign = await fetch(`/api/session/items/${item.id}/attachments/presign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        file_name: file.name,
        content_type: file.type || "application/octet-stream",
        size_bytes: file.size,
      }),
    }).catch(() => null);
    if (!presign || !presign.ok) {
      const payload = presign
        ? ((await presign.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "That attachment could not be uploaded.");
      setUploading(false);
      return;
    }
    const prepared = (await presign.json()) as {
      data: { upload_url: string; object_key: string };
    };
    const put = await fetch(prepared.data.upload_url, {
      method: "PUT",
      headers: { "Content-Type": file.type || "application/octet-stream" },
      body: file,
    }).catch(() => null);
    if (!put || !put.ok) {
      setError("The file could not be uploaded. Check your connection and try again.");
      setUploading(false);
      return;
    }
    const confirm = await fetch(`/api/session/items/${item.id}/attachments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        object_key: prepared.data.object_key,
        file_name: file.name,
        content_type: file.type || "application/octet-stream",
        size_bytes: file.size,
      }),
    }).catch(() => null);
    if (confirm?.ok) {
      await loadAttachments();
      toast.success("Attachment uploaded", file.name);
    } else {
      setError("The attachment could not be saved. Try again.");
    }
    setUploading(false);
  }

  async function downloadAttachment(id: string) {
    const response = await fetch(`/api/session/attachments/${id}/url`);
    if (!response.ok) return;
    const payload = (await response.json()) as { data: { download_url: string } };
    window.open(payload.data.download_url, "_blank");
  }

  const statusOptions = [item.status, ...(TRANSITIONS[item.status] ?? [])];

  return (
    <Drawer
      title={item.title}
      subtitle={item.key}
      widthClass="max-w-2xl"
      onClose={onClose}
      footer={
        <div className="flex items-center justify-between text-[11px] text-[var(--text-tertiary)]">
          <span>{item.type}</span>
          <span>Autosaves on change</span>
        </div>
      }
    >
      <div className="space-y-4">
        <div role="tablist" aria-label="Item sections" className="flex gap-1 border-b">
          {TABS.map((entry) => (
            <button
              key={entry}
              type="button"
              role="tab"
              aria-selected={tab === entry}
              onClick={() => setTab(entry)}
              className={cn(
                "-mb-px border-b-2 px-3 py-2 text-[13px]",
                tab === entry
                  ? "border-[var(--primary-600)] font-medium text-[var(--primary-700)]"
                  : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
              )}
            >
              {TAB_LABELS[entry]}
            </button>
          ))}
        </div>

        {error ? <InlineAlert>{error}</InlineAlert> : null}

        {tab === "details" ? (
          <div className="space-y-5">
            <div>
              <label
                htmlFor="item-title"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Title
              </label>
              <input
                id="item-title"
                value={title}
                maxLength={240}
                disabled={!canEdit}
                onChange={(event) => setTitle(event.target.value)}
                onBlur={saveTitle}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") {
                    setTitle(item.title);
                    event.currentTarget.blur();
                  }
                }}
                className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[14px] font-medium"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Status
                <select
                  value={item.status}
                  disabled={!canTransition}
                  onChange={(event) => onTransition(event.target.value)}
                  className={cn(CONTROL, "mt-1")}
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Priority
                <select
                  value={item.priority}
                  disabled={!canEdit}
                  onChange={(event) => void update({ priority: event.target.value }, "Priority")}
                  className={cn(CONTROL, "mt-1")}
                >
                  {PRIORITIES.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Assignee
                <select
                  value={item.assignee_id ?? ""}
                  disabled={!canEdit}
                  onChange={(event) =>
                    void update({ assignee_id: event.target.value || null }, "Assignee")
                  }
                  className={cn(CONTROL, "mt-1")}
                >
                  <option value="">Unassigned</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.full_name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Estimate (points)
                <input
                  type="number"
                  min={0}
                  max={1000}
                  step={0.5}
                  value={estimate}
                  disabled={!canEdit}
                  onChange={(event) => setEstimate(event.target.value)}
                  onBlur={() => {
                    const next = estimate === "" ? null : Number(estimate);
                    if (next === item.estimate_points) return;
                    if (next !== null && Number.isNaN(next)) {
                      setEstimate(item.estimate_points?.toString() ?? "");
                      return;
                    }
                    void update({ estimate_points: next }, "Estimate");
                  }}
                  className={cn(CONTROL, "mt-1")}
                />
              </label>

              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Sprint
                <select
                  value={item.sprint_id ?? ""}
                  disabled={!canEdit}
                  onChange={(event) =>
                    void update({ sprint_id: event.target.value || null }, "Sprint")
                  }
                  className={cn(CONTROL, "mt-1")}
                >
                  <option value="">Backlog</option>
                  {sprints.map((sprint) => (
                    <option key={sprint.id} value={sprint.id}>
                      {sprint.name}
                      {sprint.state === "ACTIVE" ? " · active" : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[12px] font-medium text-[var(--text-secondary)]">
                Due date
                <input
                  type="date"
                  value={item.due_date ?? ""}
                  disabled={!canEdit}
                  onChange={(event) =>
                    void update({ due_date: event.target.value || null }, "Due date")
                  }
                  className={cn(CONTROL, "mt-1")}
                />
              </label>
            </div>

            <div>
              <label
                htmlFor="item-description"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Description
              </label>
              <textarea
                id="item-description"
                rows={6}
                maxLength={20000}
                value={description}
                disabled={!canEdit}
                onChange={(event) => setDescription(event.target.value)}
                className="w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 py-2 text-[13px]"
                placeholder="Context, acceptance criteria, links…"
              />
              {canEdit ? (
                <div className="mt-2 flex justify-end">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={saveDescription}
                    disabled={description.trim() === (item.description ?? "").trim()}
                  >
                    Save description
                  </Button>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-secondary)]">
              <StatusBadge status={item.status} />
              <PriorityBadge priority={item.priority} />
              <UserPill name={item.assignee_id ? (userMap.get(item.assignee_id) ?? "Unknown user") : null} />
            </div>
          </div>
        ) : null}

        {tab === "comments" ? (
          <div>
            <ul className="space-y-2">
              {comments?.map((comment) => {
                const canManage =
                  comment.author_id === currentUserId || canModerate;
                const editing = editingId === comment.id;
                return (
                  <li
                    key={comment.id}
                    className="rounded-[var(--radius-md)] bg-[var(--bg-subtle)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[12px] text-[var(--text-tertiary)]">
                        {userMap.get(comment.author_id) ?? "Team member"} ·{" "}
                        {formatDateTime(comment.created_at)}
                        {comment.edited_at ? " · edited" : ""}
                      </p>
                      {canManage && !editing ? (
                        <span className="flex shrink-0 gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingId(comment.id);
                              setEditingBody(comment.body);
                              setError(null);
                            }}
                          >
                            <Pencil size={12} />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleting(comment)}
                          >
                            <Trash2 size={12} />
                            Delete
                          </Button>
                        </span>
                      ) : null}
                    </div>
                    {editing ? (
                      <div className="mt-2">
                        <textarea
                          value={editingBody}
                          onChange={(event) => setEditingBody(event.target.value)}
                          rows={3}
                          className="w-full rounded-[var(--radius-md)] border px-3 py-2 text-[13px]"
                        />
                        <div className="mt-2 flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => void saveComment(comment)}
                            disabled={pending || !editingBody.trim()}
                          >
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setEditingId(null);
                              setEditingBody("");
                            }}
                            disabled={pending}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1 whitespace-pre-wrap text-[13px]">
                        {comment.body}
                      </p>
                    )}
                  </li>
                );
              })}
              {comments && comments.length === 0 ? (
                <li className="text-[13px] text-[var(--text-tertiary)]">No comments yet.</li>
              ) : null}
            </ul>
            {canComment ? (
              <form onSubmit={addComment} className="mt-3 flex gap-2">
                <input
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder="Add a comment"
                  className="h-10 flex-1 rounded-[var(--radius-md)] border px-3 text-[13px]"
                />
                <Button type="submit" disabled={pending}>
                  {pending ? <Loader2 size={16} className="animate-spin" /> : null}
                  Post
                </Button>
              </form>
            ) : null}
          </div>
        ) : null}

        {tab === "attachments" ? (
          <div>
            <ul className="space-y-2">
              {attachments?.map((attachment) => (
                <li
                  key={attachment.id}
                  className="flex items-center justify-between rounded-[var(--radius-md)] border p-2 text-[13px]"
                >
                  <span className="truncate">{attachment.file_name}</span>
                  <button
                    type="button"
                    onClick={() => downloadAttachment(attachment.id)}
                    className="text-[12px] font-medium text-[var(--primary-600)]"
                  >
                    Download
                  </button>
                </li>
              ))}
              {attachments && attachments.length === 0 ? (
                <li className="text-[13px] text-[var(--text-tertiary)]">No attachments.</li>
              ) : null}
            </ul>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-[12px] font-medium text-[var(--primary-600)]">
              {uploading ? "Uploading…" : "Add attachment"}
              <input
                type="file"
                className="hidden"
                disabled={uploading}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void uploadAttachment(file);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
        ) : null}

        {tab === "links" ? (
          <ul className="space-y-2">
            {links?.map((link) => (
              <li
                key={link.id}
                className="rounded-[var(--radius-md)] border p-3 text-[13px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {link.kind === "PR"
                      ? `Pull request #${link.external_id}`
                      : `Commit ${link.external_id}`}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-medium",
                      LINK_STATE_CLASSES[link.state] ??
                        "bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
                    )}
                  >
                    {link.state}
                  </span>
                </div>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block text-[var(--primary-600)] hover:underline"
                >
                  {link.title}
                </a>
                <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                  {link.author ?? "GitHub"} · {formatDateTime(link.created_at)}
                </p>
              </li>
            ))}
            {links === null ? (
              <li className="text-[13px] text-[var(--text-tertiary)]">Loading…</li>
            ) : null}
            {links && links.length === 0 ? (
              <li className="text-[13px] text-[var(--text-tertiary)]">
                No commits or pull requests linked yet. Mention {item.key} in a commit, branch or
                PR title.
              </li>
            ) : null}
          </ul>
        ) : null}

        {tab === "history" ? (
          <ol className="space-y-3">
            {history?.map((row) => (
              <li key={row.id} className="border-l-2 border-[var(--border-default)] pl-3">
                <p className="text-[12px] text-[var(--text-tertiary)]">
                  {formatDateTime(row.created_at)} ·{" "}
                  {row.actor_id ? (userMap.get(row.actor_id) ?? "Team member") : "System"}
                </p>
                <p className="text-[13px]">
                  <span className="font-medium capitalize">{row.field}</span>{" "}
                  {row.from_value ? (
                    <span className="text-[var(--text-tertiary)] line-through">{row.from_value}</span>
                  ) : (
                    <span className="text-[var(--text-tertiary)]">—</span>
                  )}{" "}
                  → <span>{row.to_value ?? "—"}</span>
                </p>
              </li>
            ))}
            {history && history.length === 0 ? (
              <li className="text-[13px] text-[var(--text-tertiary)]">
                No changes recorded yet. Status and field edits appear here.
              </li>
            ) : null}
          </ol>
        ) : null}

        {tab === "time" ? (
          <div>
            <p className="text-[13px] text-[var(--text-secondary)]">
              {time
                ? `${formatDuration(
                    time.reduce((sum, entry) => sum + entry.duration_seconds, 0),
                  )} logged by you on this item`
                : "Loading…"}
            </p>
            <ul className="mt-3 space-y-2">
              {time?.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-[var(--radius-md)] border p-2 text-[12px] text-[var(--text-secondary)]"
                >
                  <div className="flex items-center justify-between">
                    <span>
                      {formatDateTime(entry.started_at)} – {formatTime(entry.ended_at)}
                    </span>
                    <span className="tabular">{formatDuration(entry.duration_seconds)}</span>
                  </div>
                  {entry.idle_seconds > 0 ? (
                    <p className="mt-1 text-[11px] text-[var(--warning-500)]">
                      {formatDuration(entry.idle_seconds)} idle
                      {entry.idle_note ? ` · ${entry.idle_note}` : ""}
                    </p>
                  ) : null}
                  {entry.comment ? <p className="mt-1">{entry.comment}</p> : null}
                </li>
              ))}
              {time && time.length === 0 ? (
                <li className="text-[13px] text-[var(--text-tertiary)]">
                  No time logged on this item in the last 30 days.
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </div>
      {deleting ? (
        <ConfirmDialog
          title="Delete this comment?"
          body="The comment will be hidden from the drawer. This cannot be undone."
          confirmLabel="Delete comment"
          pending={pending}
          onConfirm={() => void removeComment(deleting)}
          onCancel={() => setDeleting(null)}
        />
      ) : null}
    </Drawer>
  );
}
