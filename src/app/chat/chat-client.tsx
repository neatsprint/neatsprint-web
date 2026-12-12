"use client";

import {
  ClipboardList,
  Flag,
  Hash,
  Laptop,
  Loader2,
  Monitor,
  Plus,
  Trash2,
  Send,
  Settings2,
  ShieldAlert,
  Smartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Drawer } from "@/components/ui/drawer";
import { InlineAlert } from "@/components/ui/inline-alert";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";

export type ChatChannel = {
  id: string;
  team_id: string;
  project_id: string | null;
  name: string;
  description: string | null;
  type: string;
  archived: boolean;
  unread_count: number;
  last_message_at: string | null;
  standup_enabled: boolean;
  standup_time: string | null;
  standup_prompt: string | null;
  standup_last_posted_on: string | null;
};

export type ChatMessage = {
  id: string;
  channel_id: string;
  author_id: string | null;
  body: string | null;
  mentions: string[];
  edited_at: string | null;
  deleted: boolean;
  system: boolean;
  created_at: string;
};

type User = { id: string; full_name: string };
type Team = { id: string; name: string };

type ServerEvent = {
  type: string;
  channel_id?: string;
  message?: ChatMessage;
  id?: string;
  user_id?: string;
  user_ids?: string[];
  users?: PresenceUser[];
};

type PresenceUser = { user_id: string; clients: string[] };

const CLIENT_LABELS: Record<string, string> = {
  WEB: "Web",
  DESKTOP: "Desktop app",
  MOBILE: "Mobile app",
};

function ClientIcon({ client, size = 12 }: { client: string; size?: number }) {
  const Icon = client === "DESKTOP" ? Laptop : client === "MOBILE" ? Smartphone : Monitor;
  return <Icon size={size} aria-label={CLIENT_LABELS[client] ?? "Web"} />;
}

function MessageBody({ body }: { body: string }) {
  return (
    <div className="mt-1 space-y-1 text-[13px]">
      {body.split("\n").map((line, index) => {
        const heading = /^\*\*(.+)\*\*$/.exec(line);
        if (heading) {
          return (
            <p
              key={index}
              className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--text-tertiary)]"
            >
              {heading[1]}
            </p>
          );
        }
        if (!line.trim()) return null;
        return (
          <p key={index} className="whitespace-pre-wrap">
            {line}
          </p>
        );
      })}
    </div>
  );
}

type Report = {
  id: string;
  channel_id: string;
  channel_name: string | null;
  message_id: string;
  message: ChatMessage | null;
  reporter_id: string;
  reason: string;
  detail: string | null;
  status: string;
  created_at: string;
};

const REPORT_REASONS = [
  ["SPAM", "Spam"],
  ["ABUSE", "Harassment or abuse"],
  ["OFF_TOPIC", "Off topic"],
  ["OTHER", "Something else"],
] as const;

function wsUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
  return `${base.replace(/^http/, "ws")}/chat/ws`;
}

export function ChatClient({
  initialChannels,
  users,
  teams,
  canManage,
  canSend,
  canModerate,
  currentUserId,
}: {
  initialChannels: ChatChannel[];
  users: User[];
  teams: Team[];
  canManage: boolean;
  canSend: boolean;
  canModerate: boolean;
  currentUserId: string;
}) {
  const toast = useToast();
  const [channels, setChannels] = useState(initialChannels);
  const [selectedId, setSelectedId] = useState<string | null>(initialChannels[0]?.id ?? null);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wsState, setWsState] = useState<"connecting" | "online" | "offline">("connecting");
  const [online, setOnline] = useState<string[]>([]);
  const [presence, setPresence] = useState<PresenceUser[]>([]);
  const [typing, setTyping] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [newChannel, setNewChannel] = useState("");
  const [newTeam, setNewTeam] = useState(teams[0]?.id ?? "");
  const [reportTarget, setReportTarget] = useState<ChatMessage | null>(null);
  const [reportReason, setReportReason] = useState("SPAM");
  const [reportDetail, setReportDetail] = useState("");
  const [reportPending, setReportPending] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportsOpen, setReportsOpen] = useState(false);
  const [reports, setReports] = useState<Report[] | null>(null);
  const [openReports, setOpenReports] = useState(0);
  const [resolving, setResolving] = useState<string | null>(null);
  const [standupOpen, setStandupOpen] = useState(false);
  const [standupYesterday, setStandupYesterday] = useState("");
  const [standupToday, setStandupToday] = useState("");
  const [standupBlockers, setStandupBlockers] = useState("");
  const [standupPending, setStandupPending] = useState(false);
  const [standupError, setStandupError] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [configEnabled, setConfigEnabled] = useState(false);
  const [configTime, setConfigTime] = useState("09:30");
  const [configPrompt, setConfigPrompt] = useState("");
  const [configPending, setConfigPending] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePending, setDeletePending] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const selectedRef = useRef<string | null>(selectedId);
  const typingTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastTypingSent = useRef(0);

  const userMap = new Map(users.map((user) => [user.id, user.full_name]));
  const selected = channels.find((channel) => channel.id === selectedId) ?? null;

  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);

  const mergeMessage = useCallback((message: ChatMessage) => {
    setMessages((current) => {
      if (!current) return [message];
      const index = current.findIndex((row) => row.id === message.id);
      if (index === -1) return [...current, message];
      const copy = [...current];
      copy[index] = message;
      return copy;
    });
  }, []);

  const markRead = useCallback(async (channelId: string, messageId: string) => {
    await fetch(`/api/session/chat/channels/${channelId}/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message_id: messageId }),
    }).catch(() => null);
    setChannels((current) =>
      current.map((channel) =>
        channel.id === channelId ? { ...channel, unread_count: 0 } : channel,
      ),
    );
  }, []);

  const openChannel = useCallback(
    async (channelId: string) => {
      setSelectedId(channelId);
      setMessages(null);
      setNextCursor(null);
      setError(null);
      const response = await fetch(`/api/session/chat/channels/${channelId}/messages`).catch(
        () => null,
      );
      if (!response?.ok) {
        setMessages([]);
        setError("That channel could not be loaded.");
        return;
      }
      const payload = (await response.json()) as {
        data: ChatMessage[];
        meta: { next_cursor: string | null };
      };
      setMessages(payload.data);
      setNextCursor(payload.meta.next_cursor ?? null);
      const last = payload.data[payload.data.length - 1];
      if (last) void markRead(channelId, last.id);
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "subscribe", channel_id: channelId }));
      }
    },
    [markRead],
  );

  useEffect(() => {
    const channelId = initialChannels[0]?.id;
    if (channelId) void openChannel(channelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let disposed = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let socket: WebSocket | null = null;

    async function connect() {
      if (disposed) return;
      setWsState("connecting");
      const response = await fetch("/api/session/chat/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ client: "WEB" }),
      }).catch(() => null);
      if (!response?.ok || disposed) {
        setWsState("offline");
        retry = setTimeout(connect, 5000);
        return;
      }
      const payload = (await response.json()) as { data: { ticket: string } };
      socket = new WebSocket(`${wsUrl()}?ticket=${payload.data.ticket}`);
      wsRef.current = socket;
      socket.onopen = () => {
        setWsState("online");
        if (selectedRef.current) {
          socket?.send(
            JSON.stringify({ type: "subscribe", channel_id: selectedRef.current }),
          );
        }
      };
      socket.onmessage = (event) => {
        let data: ServerEvent;
        try {
          data = JSON.parse(event.data as string) as ServerEvent;
        } catch {
          return;
        }
        if (data.type === "ready" || data.type === "presence") {
          setOnline(data.user_ids ?? []);
          setPresence(data.users ?? []);
        } else if (data.type === "message" && data.message) {
          if (data.channel_id === selectedRef.current) {
            mergeMessage(data.message);
            if (!data.message.deleted) void markRead(data.message.channel_id, data.message.id);
          } else {
            setChannels((current) =>
              current.map((channel) =>
                channel.id === data.channel_id
                  ? { ...channel, unread_count: channel.unread_count + 1 }
                  : channel,
              ),
            );
          }
        } else if (data.type === "message_updated" && data.message) {
          if (data.channel_id === selectedRef.current) mergeMessage(data.message);
        } else if (data.type === "message_deleted" && data.id) {
          setMessages((current) =>
            current?.map((row) =>
              row.id === data.id ? { ...row, deleted: true, body: null } : row,
            ) ?? current,
          );
        } else if (data.type === "typing" && data.user_id) {
          if (data.channel_id !== selectedRef.current) return;
          const userId = data.user_id;
          setTyping((current) => (current.includes(userId) ? current : [...current, userId]));
          const existing = typingTimers.current.get(userId);
          if (existing) clearTimeout(existing);
          typingTimers.current.set(
            userId,
            setTimeout(() => {
              setTyping((current) => current.filter((value) => value !== userId));
              typingTimers.current.delete(userId);
            }, 4000),
          );
        }
      };
      socket.onclose = () => {
        if (disposed) return;
        setWsState("offline");
        retry = setTimeout(connect, 3000);
      };
    }

    void connect();
    return () => {
      disposed = true;
      if (retry) clearTimeout(retry);
      socket?.close();
      wsRef.current = null;
    };
  }, [mergeMessage, markRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages?.length]);

  async function loadEarlier() {
    if (!selectedId || !nextCursor) return;
    const response = await fetch(
      `/api/session/chat/channels/${selectedId}/messages?before=${nextCursor}`,
    ).catch(() => null);
    if (!response?.ok) return;
    const payload = (await response.json()) as {
      data: ChatMessage[];
      meta: { next_cursor: string | null };
    };
    setMessages((current) => [...payload.data, ...(current ?? [])]);
    setNextCursor(payload.meta.next_cursor ?? null);
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedId || !body.trim()) return;
    setPending(true);
    setError(null);
    const response = await fetch(`/api/session/chat/channels/${selectedId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: body.trim() }),
    }).catch(() => null);
    setPending(false);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The message could not be sent.");
      return;
    }
    const payload = (await response.json()) as { data: ChatMessage };
    setBody("");
    mergeMessage(payload.data);
    void markRead(selectedId, payload.data.id);
  }

  function notifyTyping() {
    if (!selectedId) return;
    const now = Date.now();
    if (now - lastTypingSent.current < 3000) return;
    lastTypingSent.current = now;
    wsRef.current?.send(JSON.stringify({ type: "typing", channel_id: selectedId }));
  }

  async function createChannel(event: React.FormEvent) {
    event.preventDefault();
    if (!newChannel.trim() || !newTeam) return;
    setCreating(true);
    setError(null);
    const response = await fetch("/api/session/chat/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ team_id: newTeam, name: newChannel.trim() }),
    }).catch(() => null);
    setCreating(false);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The channel could not be created.");
      return;
    }
    const payload = (await response.json()) as { data: ChatChannel };
    setChannels((current) => [...current, payload.data]);
    setNewChannel("");
    toast.success("Channel created", payload.data.name);
    void openChannel(payload.data.id);
  }

  async function deleteChannel() {
    if (!selectedId) return;
    setDeletePending(true);
    setError(null);
    const response = await fetch(`/api/session/chat/channels/${selectedId}`, {
      method: "DELETE",
    }).catch(() => null);
    setDeletePending(false);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setDeleteOpen(false);
      setError(payload.detail ?? "The channel could not be deleted.");
      return;
    }
    const remaining = channels.filter((channel) => channel.id !== selectedId);
    setChannels(remaining);
    setSelectedId(remaining[0]?.id ?? null);
    setDeleteOpen(false);
    toast.success("Channel deleted", "Messages are retained for audit.");
  }

  const refreshReportCount = useCallback(async () => {
    const response = await fetch("/api/session/chat/reports/count").catch(() => null);
    if (!response?.ok) return;
    const payload = (await response.json()) as { data: { open: number } };
    setOpenReports(payload.data.open);
  }, []);

  useEffect(() => {
    if (canModerate) void refreshReportCount();
  }, [canModerate, refreshReportCount]);

  async function openReportQueue() {
    setReportsOpen(true);
    setReports(null);
    const response = await fetch("/api/session/chat/reports?status=OPEN").catch(() => null);
    if (!response?.ok) {
      setReports([]);
      return;
    }
    const payload = (await response.json()) as { data: Report[] };
    setReports(payload.data);
  }

  async function submitReport(event: React.FormEvent) {
    event.preventDefault();
    if (!reportTarget) return;
    setReportPending(true);
    setReportError(null);
    const response = await fetch(`/api/session/chat/messages/${reportTarget.id}/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason: reportReason,
        detail: reportDetail.trim() || null,
      }),
    }).catch(() => null);
    setReportPending(false);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setReportError(payload.detail ?? "The report could not be sent.");
      return;
    }
    toast.success("Report sent", "A moderator will review it.");
    setReportTarget(null);
    setReportDetail("");
    setReportReason("SPAM");
    if (canModerate) void refreshReportCount();
  }

  async function resolveReport(report: Report, action: "DELETE_MESSAGE" | "DISMISS") {
    setResolving(report.id);
    const response = await fetch(`/api/session/chat/reports/${report.id}/resolve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => null);
    setResolving(null);
    if (!response?.ok) {
      toast.error("Report not resolved", "Try again or check your permissions.");
      return;
    }
    setReports((current) => current?.filter((row) => row.id !== report.id) ?? current);
    setOpenReports((current) => Math.max(0, current - 1));
    if (action === "DELETE_MESSAGE") {
      setMessages((current) =>
        current?.map((row) =>
          row.id === report.message_id ? { ...row, deleted: true, body: null } : row,
        ) ?? current,
      );
      toast.success("Message deleted");
    } else {
      toast.success("Report dismissed");
    }
  }

  function openStandup() {
    setStandupOpen(true);
    setStandupError(null);
  }

  async function submitStandup(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedId) return;
    setStandupPending(true);
    setStandupError(null);
    const response = await fetch(`/api/session/chat/channels/${selectedId}/standup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        yesterday: standupYesterday.trim() || null,
        today: standupToday.trim() || null,
        blockers: standupBlockers.trim() || null,
      }),
    }).catch(() => null);
    setStandupPending(false);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setStandupError(payload.detail ?? "The scrum update could not be posted.");
      return;
    }
    const payload = (await response.json()) as { data: ChatMessage };
    mergeMessage(payload.data);
    void markRead(selectedId, payload.data.id);
    setStandupYesterday("");
    setStandupToday("");
    setStandupBlockers("");
    setStandupOpen(false);
    toast.success("Scrum update posted", selected?.name ?? "Channel");
  }

  function openConfig() {
    setConfigEnabled(selected?.standup_enabled ?? false);
    setConfigTime(selected?.standup_time ?? "09:30");
    setConfigPrompt(selected?.standup_prompt ?? "");
    setConfigError(null);
    setConfigOpen(true);
  }

  async function saveConfig(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedId) return;
    setConfigPending(true);
    setConfigError(null);
    const response = await fetch(`/api/session/chat/channels/${selectedId}/standup`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: configEnabled,
        time: configTime || null,
        prompt: configPrompt.trim() || null,
      }),
    }).catch(() => null);
    setConfigPending(false);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setConfigError(payload.detail ?? "The reminder could not be saved.");
      return;
    }
    const payload = (await response.json()) as { data: ChatChannel };
    setChannels((current) =>
      current.map((channel) => (channel.id === payload.data.id ? payload.data : channel)),
    );
    setConfigOpen(false);
    toast.success(
      payload.data.standup_enabled ? "Daily scrum reminder on" : "Daily scrum reminder off",
      payload.data.standup_enabled
        ? `Next prompt at ${payload.data.standup_time} UTC`
        : selected?.name,
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <aside className="rounded-[var(--radius-lg)] border bg-[var(--bg-surface)]">
        <header className="flex items-center justify-between border-b px-3 py-2">
          <h2 className="text-[13px] font-semibold">Channels</h2>
          <details className="relative">
            <summary
              className={cn(
                "flex cursor-pointer list-none items-center gap-1 text-[11px]",
                wsState === "online"
                  ? "text-[var(--success-600)]"
                  : "text-[var(--text-tertiary)]",
              )}
            >
              {wsState === "online" ? <Wifi size={12} /> : <WifiOff size={12} />}
              {wsState === "online" ? `${online.length} online` : "offline"}
            </summary>
            {wsState === "online" && presence.length > 0 ? (
              <div className="absolute right-0 z-10 mt-1 w-56 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-e2)]">
                <p className="px-1 pb-1 text-[10px] uppercase tracking-wide text-[var(--text-tertiary)]">
                  Online now
                </p>
                <ul className="space-y-1">
                  {presence.map((row) => (
                    <li
                      key={row.user_id}
                      className="flex items-center justify-between gap-2 px-1 text-[12px]"
                    >
                      <span className="min-w-0 truncate">
                        {userMap.get(row.user_id) ?? "Team member"}
                        {row.user_id === currentUserId ? " (you)" : ""}
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-[var(--text-tertiary)]">
                        {row.clients.map((client) => (
                          <span key={client} title={CLIENT_LABELS[client] ?? "Web"}>
                            <ClientIcon client={client} />
                          </span>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </details>
        </header>
        <ul className="max-h-[520px] overflow-y-auto p-1">
          {channels.map((channel) => (
            <li key={channel.id}>
              <button
                type="button"
                onClick={() => void openChannel(channel.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-[var(--radius-md)] px-2 py-2 text-left text-[13px]",
                  channel.id === selectedId
                    ? "bg-[var(--primary-50)] text-[var(--primary-700)]"
                    : "hover:bg-[var(--bg-subtle)]",
                )}
              >
                <Hash size={14} />
                <span className="min-w-0 flex-1 truncate">{channel.name}</span>
                {channel.unread_count > 0 ? (
                  <span className="rounded-full bg-[var(--primary-600)] px-1.5 text-[10px] font-semibold text-white">
                    {channel.unread_count}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
          {channels.length === 0 ? (
            <li className="px-2 py-4 text-[12px] text-[var(--text-tertiary)]">
              No channels yet.
            </li>
          ) : null}
        </ul>
        {canManage && teams.length > 0 ? (
          <form onSubmit={createChannel} className="border-t p-2">
            <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
              New channel
              <input
                value={newChannel}
                onChange={(event) => setNewChannel(event.target.value)}
                placeholder="general"
                className="mt-1 h-8 w-full rounded-[var(--radius-md)] border px-2 text-[12px]"
              />
            </label>
            <select
              value={newTeam}
              onChange={(event) => setNewTeam(event.target.value)}
              aria-label="Team"
              className="mt-1 h-8 w-full rounded-[var(--radius-md)] border px-2 text-[12px]"
            >
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              size="sm"
              className="mt-2 w-full"
              disabled={creating || !newChannel.trim()}
            >
              {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              Create
            </Button>
          </form>
        ) : null}
      </aside>

      <section className="flex min-h-[560px] flex-col rounded-[var(--radius-lg)] border bg-[var(--bg-surface)]">
        <header className="flex flex-wrap items-start justify-between gap-2 border-b px-4 py-3">
          <div>
            <h2 className="flex items-center gap-2 text-[15px] font-semibold">
              <Hash size={16} />
              {selected?.name ?? "Select a channel"}
            </h2>
            {selected?.description ? (
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                {selected.description}
              </p>
            ) : null}
            {selected?.standup_enabled ? (
              <p className="mt-0.5 text-[11px] text-[var(--text-tertiary)]">
                Daily scrum prompt at {selected.standup_time ?? "—"} UTC
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selected && canSend && !selected.archived ? (
              <Button variant="secondary" size="sm" onClick={openStandup}>
                <ClipboardList size={14} />
                Daily scrum
              </Button>
            ) : null}
            {selected && canManage ? (
              <Button variant="ghost" size="sm" onClick={openConfig}>
                <Settings2 size={14} />
                Reminder
              </Button>
            ) : null}
            {selected && canManage ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-[var(--danger-600)]"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 size={14} />
                Delete
              </Button>
            ) : null}
            {canModerate ? (
              <Button variant="secondary" size="sm" onClick={() => void openReportQueue()}>
                <ShieldAlert size={14} />
                Reports{openReports > 0 ? ` (${openReports})` : ""}
              </Button>
            ) : null}
          </div>
        </header>

        {error ? <div className="px-4 pt-3"><InlineAlert>{error}</InlineAlert></div> : null}

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {nextCursor ? (
            <div className="text-center">
              <Button variant="ghost" size="sm" onClick={() => void loadEarlier()}>
                Load earlier messages
              </Button>
            </div>
          ) : null}
          {messages === null ? (
            <p className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
              <Loader2 size={14} className="animate-spin" />
              Loading messages…
            </p>
          ) : messages.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              No messages yet. Say hello.
            </p>
          ) : (
            messages.map((message) =>
              message.system ? (
                <article
                  key={message.id}
                  className="rounded-[var(--radius-md)] border border-dashed bg-[var(--bg-subtle)] p-3"
                >
                  <p className="text-[11px] font-medium text-[var(--text-tertiary)]">
                    Daily scrum · {formatDateTime(message.created_at)}
                  </p>
                  {message.deleted ? (
                    <p className="mt-1 text-[12px] italic text-[var(--text-tertiary)]">
                      Message deleted
                    </p>
                  ) : (
                    <MessageBody body={message.body ?? ""} />
                  )}
                </article>
              ) : (
                <article
                  key={message.id}
                  className={cn(
                    "rounded-[var(--radius-md)] border p-3",
                    message.author_id === currentUserId
                      ? "border-[var(--primary-100)] bg-[var(--primary-50)]"
                      : "bg-[var(--bg-subtle)]",
                  )}
                >
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    {userMap.get(message.author_id ?? "") ?? "Team member"} ·{" "}
                    {formatDateTime(message.created_at)}
                    {message.edited_at ? " · edited" : ""}
                  </p>
                  {message.deleted ? (
                    <p className="mt-1 text-[12px] italic text-[var(--text-tertiary)]">
                      Message deleted
                    </p>
                  ) : (
                    <MessageBody body={message.body ?? ""} />
                  )}
                  {!message.deleted && message.author_id !== currentUserId ? (
                    <div className="mt-1 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setReportTarget(message);
                          setReportError(null);
                        }}
                      >
                        <Flag size={12} />
                        Report
                      </Button>
                    </div>
                  ) : null}
                </article>
              ),
            )
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t px-4 py-2">
          {typing.length > 0 ? (
            <p className="mb-1 text-[11px] text-[var(--text-tertiary)]">
              {typing.map((id) => userMap.get(id) ?? "Someone").join(", ")}{" "}
              {typing.length === 1 ? "is" : "are"} typing…
            </p>
          ) : null}
          <form onSubmit={send} className="flex gap-2">
            <input
              value={body}
              onChange={(event) => {
                setBody(event.target.value);
                notifyTyping();
              }}
              placeholder={
                !selectedId
                  ? "Select a channel first"
                  : canSend
                    ? "Write a message"
                    : "You can read this channel but not post"
              }
              disabled={!selectedId || pending || !canSend}
              className="h-10 flex-1 rounded-[var(--radius-md)] border px-3 text-[13px]"
            />
            <Button
              type="submit"
              disabled={!selectedId || pending || !body.trim() || !canSend}
            >
              {pending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              Send
            </Button>
          </form>
        </div>
      </section>

      {reportTarget ? (
        <Drawer
          title="Report a message"
          subtitle={userMap.get(reportTarget.author_id ?? "") ?? "Team member"}
          onClose={() => {
            if (!reportPending) setReportTarget(null);
          }}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReportTarget(null)}
                disabled={reportPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={(event) => void submitReport(event)}
                disabled={reportPending}
              >
                {reportPending ? <Loader2 size={16} className="animate-spin" /> : null}
                Send report
              </Button>
            </div>
          }
        >
          <p className="rounded-[var(--radius-md)] bg-[var(--bg-subtle)] p-3 text-[13px]">
            {reportTarget.body}
          </p>
          {reportError ? (
            <p role="alert" className="mt-3 text-[13px] text-[var(--danger-600)]">
              {reportError}
            </p>
          ) : null}
          <label className="mt-4 block text-[12px] font-medium text-[var(--text-secondary)]">
            Reason
            <select
              value={reportReason}
              onChange={(event) => setReportReason(event.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
            >
              {REPORT_REASONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-[12px] font-medium text-[var(--text-secondary)]">
            Details (optional)
            <textarea
              value={reportDetail}
              onChange={(event) => setReportDetail(event.target.value)}
              rows={3}
              maxLength={1000}
              className="mt-1 w-full rounded-[var(--radius-md)] border px-3 py-2 text-[13px]"
            />
          </label>
          <p className="mt-3 text-[12px] text-[var(--text-tertiary)]">
            Moderators see your name with the report. The author is not notified automatically.
          </p>
        </Drawer>
      ) : null}

      {deleteOpen && selected ? (
        <ConfirmDialog
          title={`Delete #${selected.name}?`}
          body="This removes the channel for everyone on the team. Messages are retained for audit but cannot be reopened from the app."
          confirmLabel="Delete channel"
          pending={deletePending}
          onConfirm={() => void deleteChannel()}
          onCancel={() => setDeleteOpen(false)}
        />
      ) : null}

      {standupOpen ? (
        <Drawer
          title="Daily scrum"
          subtitle={selected?.name ?? "Channel"}
          onClose={() => {
            if (!standupPending) setStandupOpen(false);
          }}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStandupOpen(false)}
                disabled={standupPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={(event) => void submitStandup(event)}
                disabled={standupPending}
              >
                {standupPending ? <Loader2 size={16} className="animate-spin" /> : null}
                Post update
              </Button>
            </div>
          }
        >
          <p className="text-[12px] text-[var(--text-secondary)]">
            Posted to the channel as one message with Yesterday, Today and Blockers sections.
            Empty answers show a dash.
          </p>
          {standupError ? (
            <p role="alert" className="mt-3 text-[13px] text-[var(--danger-600)]">
              {standupError}
            </p>
          ) : null}
          <label className="mt-4 block text-[12px] font-medium text-[var(--text-secondary)]">
            Yesterday
            <textarea
              value={standupYesterday}
              onChange={(event) => setStandupYesterday(event.target.value)}
              rows={2}
              maxLength={2000}
              className="mt-1 w-full rounded-[var(--radius-md)] border px-3 py-2 text-[13px]"
            />
          </label>
          <label className="mt-3 block text-[12px] font-medium text-[var(--text-secondary)]">
            Today
            <textarea
              value={standupToday}
              onChange={(event) => setStandupToday(event.target.value)}
              rows={2}
              maxLength={2000}
              className="mt-1 w-full rounded-[var(--radius-md)] border px-3 py-2 text-[13px]"
            />
          </label>
          <label className="mt-3 block text-[12px] font-medium text-[var(--text-secondary)]">
            Blockers
            <textarea
              value={standupBlockers}
              onChange={(event) => setStandupBlockers(event.target.value)}
              rows={2}
              maxLength={2000}
              className="mt-1 w-full rounded-[var(--radius-md)] border px-3 py-2 text-[13px]"
            />
          </label>
        </Drawer>
      ) : null}

      {configOpen ? (
        <Drawer
          title="Daily scrum reminder"
          subtitle={selected?.name ?? "Channel"}
          onClose={() => {
            if (!configPending) setConfigOpen(false);
          }}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setConfigOpen(false)}
                disabled={configPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={(event) => void saveConfig(event)}
                disabled={configPending || (configEnabled && !configTime)}
              >
                {configPending ? <Loader2 size={16} className="animate-spin" /> : null}
                Save reminder
              </Button>
            </div>
          }
        >
          {configError ? (
            <p role="alert" className="mb-3 text-[13px] text-[var(--danger-600)]">
              {configError}
            </p>
          ) : null}
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={configEnabled}
              onChange={(event) => setConfigEnabled(event.target.checked)}
            />
            Post a prompt each day
          </label>
          <label className="mt-4 block text-[12px] font-medium text-[var(--text-secondary)]">
            Time (UTC)
            <input
              type="time"
              value={configTime}
              onChange={(event) => setConfigTime(event.target.value)}
              required={configEnabled}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
            />
          </label>
          <label className="mt-3 block text-[12px] font-medium text-[var(--text-secondary)]">
            Prompt (optional)
            <textarea
              value={configPrompt}
              onChange={(event) => setConfigPrompt(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Daily scrum: post your Yesterday, Today and Blockers."
              className="mt-1 w-full rounded-[var(--radius-md)] border px-3 py-2 text-[13px]"
            />
          </label>
          <p className="mt-3 text-[12px] text-[var(--text-tertiary)]">
            One prompt is posted per channel per day. Leave the prompt blank to use the default
            wording.
          </p>
        </Drawer>
      ) : null}

      {reportsOpen ? (
        <Drawer
          title="Report queue"
          subtitle="Open reports in this workspace"
          onClose={() => setReportsOpen(false)}
          footer={
            <div className="flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setReportsOpen(false)}>
                Close
              </Button>
            </div>
          }
        >
          {reports === null ? (
            <p className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
              <Loader2 size={14} className="animate-spin" />
              Loading reports…
            </p>
          ) : reports.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              No open reports. The workspace is tidy.
            </p>
          ) : (
            <ul className="space-y-3">
              {reports.map((report) => (
                <li key={report.id} className="rounded-[var(--radius-md)] border p-3 text-[13px]">
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    #{report.channel_name ?? "channel"} ·{" "}
                    {userMap.get(report.reporter_id) ?? "Team member"} ·{" "}
                    {formatDateTime(report.created_at)}
                  </p>
                  <p className="mt-1 font-medium">{report.reason.replace("_", " ")}</p>
                  {report.detail ? <p className="mt-1">{report.detail}</p> : null}
                  <p className="mt-2 whitespace-pre-wrap rounded-[var(--radius-md)] bg-[var(--bg-subtle)] p-2 text-[12px]">
                    {report.message?.deleted
                      ? "Message deleted"
                      : report.message?.body ?? "(message unavailable)"}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => void resolveReport(report, "DELETE_MESSAGE")}
                      disabled={resolving !== null}
                    >
                      {resolving === report.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : null}
                      Delete message
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => void resolveReport(report, "DISMISS")}
                      disabled={resolving !== null}
                    >
                      Dismiss
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Drawer>
      ) : null}
    </div>
  );
}
