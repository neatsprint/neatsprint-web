"use client";

import { Copy, Loader2, Plus, Send, Webhook } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Drawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/dates";

export type WebhookRow = {
  id: string;
  name: string;
  url: string;
  description: string | null;
  event_types: string[];
  active: boolean;
  created_at: string;
  last_delivery_at: string | null;
  last_delivery_status: string | null;
};

type EventType = { type: string; description: string };
type Delivery = {
  id: string;
  event_type: string;
  status: string;
  attempts: number;
  response_status: number | null;
  last_error: string | null;
  next_attempt_at: string;
  delivered_at: string | null;
  created_at: string;
};

const DELIVERY_CLASSES: Record<string, string> = {
  DELIVERED: "text-[var(--success-600)]",
  PENDING: "text-[var(--warning-500)]",
  FAILED: "text-[var(--danger-600)]",
};

export function Webhooks({
  hooks,
  eventTypes,
}: {
  hooks: WebhookRow[];
  eventTypes: EventType[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [events, setEvents] = useState<string[]>(["item.created", "item.transitioned"]);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ name: string; secret: string } | null>(null);
  const [removing, setRemoving] = useState<WebhookRow | null>(null);
  const [deliveriesFor, setDeliveriesFor] = useState<WebhookRow | null>(null);
  const [deliveries, setDeliveries] = useState<Delivery[] | null>(null);

  function start() {
    setName("");
    setUrl("");
    setDescription("");
    setEvents(["item.created", "item.transitioned"]);
    setError(null);
    setCreated(null);
    setOpen(true);
  }

  function toggleEvent(type: string) {
    setEvents((current) =>
      current.includes(type) ? current.filter((value) => value !== type) : [...current, type],
    );
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim() || !url.trim()) {
      setError("Give the webhook a name and a URL.");
      return;
    }
    if (events.length === 0) {
      setError("Choose at least one event.");
      return;
    }
    setPending("create");
    const response = await fetch("/api/session/iam/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        url: url.trim(),
        description: description.trim() || null,
        event_types: events,
      }),
    }).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The webhook could not be created.");
      return;
    }
    const payload = (await response.json()) as { data: WebhookRow & { secret: string } };
    setCreated({ name: payload.data.name, secret: payload.data.secret });
    toast.success("Webhook created", payload.data.name);
    router.refresh();
  }

  async function patch(hook: WebhookRow, body: Record<string, unknown>, message: string) {
    setPending(`patch-${hook.id}`);
    const response = await fetch(`/api/session/iam/webhooks/${hook.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      toast.error("Webhook not updated", "Check the URL and your permissions.");
      return;
    }
    toast.success(message, hook.name);
    router.refresh();
  }

  async function sendTest(hook: WebhookRow) {
    setPending(`test-${hook.id}`);
    const response = await fetch(`/api/session/iam/webhooks/${hook.id}/test`, {
      method: "POST",
    }).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      toast.error("Test not queued", "The delivery worker will retry real failures.");
      return;
    }
    toast.success("Test delivery queued", "Open the delivery log to watch it.");
    router.refresh();
  }

  async function remove(hook: WebhookRow) {
    setPending(`remove-${hook.id}`);
    const response = await fetch(`/api/session/iam/webhooks/${hook.id}`, {
      method: "DELETE",
    }).catch(() => null);
    setPending(null);
    setRemoving(null);
    if (!response?.ok) {
      toast.error("Webhook not removed", "Check your permissions and try again.");
      return;
    }
    toast.success("Webhook removed", hook.name);
    router.refresh();
  }

  async function openDeliveries(hook: WebhookRow) {
    setDeliveriesFor(hook);
    setDeliveries(null);
    const response = await fetch(`/api/session/iam/webhooks/${hook.id}/deliveries`).catch(
      () => null,
    );
    if (!response?.ok) {
      setDeliveries([]);
      return;
    }
    const payload = (await response.json()) as { data: Delivery[] };
    setDeliveries(payload.data);
  }

  return (
    <section className="overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] shadow-[var(--shadow-e1)]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-[var(--bg-subtle)] px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-[13px] font-semibold">
            <Webhook size={15} />
            Webhooks
          </h2>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Signed with <code>X-NeatSprint-Signature: sha256=…</code>; retried 5 times with
            backoff.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={start}>
          <Plus size={14} />
          New webhook
        </Button>
      </header>

      {hooks.length === 0 ? (
        <p className="px-4 py-8 text-center text-[13px] text-[var(--text-secondary)]">
          No webhooks yet. Send domain events to your own automation.
        </p>
      ) : (
        <ul className="divide-y">
          {hooks.map((hook) => (
            <li key={hook.id} className="px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-[13px] font-medium">
                    {hook.name}
                    <span
                      className={`text-[11px] ${
                        hook.active
                          ? "text-[var(--success-600)]"
                          : "text-[var(--text-tertiary)]"
                      }`}
                    >
                      {hook.active ? "Active" : "Paused"}
                    </span>
                  </p>
                  <code className="mono mt-0.5 block break-all text-[11px] text-[var(--text-tertiary)]">
                    {hook.url}
                  </code>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    {hook.event_types.join(", ")}
                  </p>
                  <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                    {hook.last_delivery_at
                      ? `Last delivery ${hook.last_delivery_status} · ${formatDateTime(
                          hook.last_delivery_at,
                        )}`
                      : "No deliveries yet"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void sendTest(hook)}
                    disabled={pending !== null}
                  >
                    {pending === `test-${hook.id}` ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Send size={13} />
                    )}
                    Test
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void openDeliveries(hook)}>
                    Log
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      void patch(
                        hook,
                        { active: !hook.active },
                        hook.active ? "Webhook paused" : "Webhook resumed",
                      )
                    }
                    disabled={pending !== null}
                  >
                    {hook.active ? "Pause" : "Resume"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setRemoving(hook)}>
                    Remove
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <Drawer
          title="New webhook"
          subtitle="One secret per endpoint"
          onClose={() => {
            if (!pending) setOpen(false);
          }}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setOpen(false)}
                disabled={pending !== null}
              >
                Close
              </Button>
              {!created ? (
                <Button
                  size="sm"
                  onClick={(event) => void create(event)}
                  disabled={pending !== null || events.length === 0}
                >
                  {pending === "create" ? <Loader2 size={16} className="animate-spin" /> : null}
                  Create webhook
                </Button>
              ) : null}
            </div>
          }
        >
          {created ? (
            <div>
              <p className="text-[13px]">
                Signing secret for <span className="font-medium">{created.name}</span>. Verify every
                request with HMAC-SHA256 over the raw body using this value.
              </p>
              <code className="mono mt-3 block break-all rounded-[var(--radius-md)] border bg-[var(--bg-subtle)] p-3 text-[12px]">
                {created.secret}
              </code>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => {
                  void navigator.clipboard?.writeText(created.secret);
                  toast.success("Secret copied");
                }}
              >
                <Copy size={14} />
                Copy secret
              </Button>
              <p className="mt-3 text-[12px] text-[var(--text-secondary)]">
                It is shown once. Rotate by creating a replacement endpoint.
              </p>
            </div>
          ) : (
            <div>
              {error ? (
                <p role="alert" className="mb-3 text-[13px] text-[var(--danger-600)]">
                  {error}
                </p>
              ) : null}
              <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                Name
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Data warehouse sync"
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
                />
              </label>
              <label className="mt-3 block text-[12px] font-medium text-[var(--text-secondary)]">
                Endpoint URL
                <input
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com/neatsprint/webhook"
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
                />
              </label>
              <label className="mt-3 block text-[12px] font-medium text-[var(--text-secondary)]">
                Description (optional)
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
                />
              </label>
              <h3 className="mt-4 text-[13px] font-semibold">Events</h3>
              <div className="mt-2 space-y-1 rounded-[var(--radius-md)] border p-2">
                {eventTypes.map((event) => (
                  <label key={event.type} className="flex items-start gap-2 p-1">
                    <input
                      type="checkbox"
                      checked={events.includes(event.type)}
                      onChange={() => toggleEvent(event.type)}
                      className="mt-0.5"
                    />
                    <span>
                      <code className="mono text-[12px]">{event.type}</code>
                      <span className="ml-2 text-[12px] text-[var(--text-secondary)]">
                        {event.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </Drawer>
      ) : null}

      {deliveriesFor ? (
        <Drawer
          title={`Deliveries for ${deliveriesFor.name}`}
          subtitle={deliveriesFor.url}
          onClose={() => setDeliveriesFor(null)}
          footer={
            <div className="flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setDeliveriesFor(null)}>
                Close
              </Button>
            </div>
          }
        >
          {deliveries === null ? (
            <p className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
              <Loader2 size={14} className="animate-spin" />
              Loading deliveries…
            </p>
          ) : deliveries.length === 0 ? (
            <p className="text-[13px] text-[var(--text-secondary)]">
              No deliveries yet. Use Test to send one now.
            </p>
          ) : (
            <ul className="space-y-2">
              {deliveries.map((delivery) => (
                <li key={delivery.id} className="rounded-[var(--radius-md)] border p-3 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <code className="mono">{delivery.event_type}</code>
                    <span
                      className={`text-[11px] font-medium ${
                        DELIVERY_CLASSES[delivery.status] ?? "text-[var(--text-secondary)]"
                      }`}
                    >
                      {delivery.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[var(--text-secondary)]">
                    {formatDateTime(delivery.created_at)} · attempt {delivery.attempts} ·{" "}
                    {delivery.response_status
                      ? `HTTP ${delivery.response_status}`
                      : delivery.status === "PENDING"
                        ? `next ${formatDateTime(delivery.next_attempt_at)}`
                        : "no response"}
                  </p>
                  {delivery.last_error ? (
                    <p className="mt-1 break-words text-[var(--danger-600)]">
                      {delivery.last_error}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Drawer>
      ) : null}

      {removing ? (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          body="Events stop being sent to this URL immediately. The delivery log is deleted with it."
          confirmLabel="Remove webhook"
          pending={pending === `remove-${removing.id}`}
          onConfirm={() => void remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
    </section>
  );
}
