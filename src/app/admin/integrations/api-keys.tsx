"use client";

import { Copy, KeyRound, Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Drawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";
import { formatDateTime } from "@/lib/dates";

export type ApiKeyRow = {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  status: string;
  created_at: string;
  last_used_at: string | null;
  expires_at: string | null;
};

type Permission = { code: string; description: string | null };

const STATUS_CLASSES: Record<string, string> = {
  ACTIVE: "text-[var(--success-600)]",
  REVOKED: "text-[var(--danger-600)]",
  EXPIRED: "text-[var(--text-tertiary)]",
};

export function ApiKeys({ keys, permissions }: { keys: ApiKeyRow[]; permissions: Permission[] }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [expiresInDays, setExpiresInDays] = useState("365");
  const [search, setSearch] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ name: string; key: string } | null>(null);
  const [revoking, setRevoking] = useState<ApiKeyRow | null>(null);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return permissions;
    return permissions.filter(
      (permission) =>
        permission.code.toLowerCase().includes(term) ||
        (permission.description ?? "").toLowerCase().includes(term),
    );
  }, [permissions, search]);

  function toggle(code: string) {
    setScopes((current) =>
      current.includes(code) ? current.filter((value) => value !== code) : [...current, code],
    );
  }

  function start() {
    setName("");
    setScopes(["task:project:view", "task:item:view"].filter((code) =>
      permissions.some((permission) => permission.code === code),
    ));
    setExpiresInDays("365");
    setSearch("");
    setError(null);
    setCreated(null);
    setOpen(true);
  }

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Give the key a name.");
      return;
    }
    if (scopes.length === 0) {
      setError("Choose at least one scope.");
      return;
    }
    setPending("create");
    const response = await fetch("/api/session/iam/api-keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        scopes,
        expires_in_days: expiresInDays ? Number(expiresInDays) : null,
      }),
    }).catch(() => null);
    setPending(null);
    if (!response?.ok) {
      const payload = response
        ? ((await response.json().catch(() => ({}))) as { detail?: string })
        : {};
      setError(payload.detail ?? "The key could not be created.");
      return;
    }
    const payload = (await response.json()) as { data: ApiKeyRow & { key: string } };
    setCreated({ name: payload.data.name, key: payload.data.key });
    toast.success("API key created", payload.data.name);
    router.refresh();
  }

  async function revoke(key: ApiKeyRow) {
    setPending(key.id);
    const response = await fetch(`/api/session/iam/api-keys/${key.id}/revoke`, {
      method: "POST",
    }).catch(() => null);
    setPending(null);
    setRevoking(null);
    if (!response?.ok) {
      toast.error("Key not revoked", "Check your permissions and try again.");
      return;
    }
    toast.success("API key revoked", key.name);
    router.refresh();
  }

  return (
    <section className="mb-6 overflow-hidden rounded-[var(--radius-lg)] border bg-[var(--bg-surface)] shadow-[var(--shadow-e1)]">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-[var(--bg-subtle)] px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-[13px] font-semibold">
            <KeyRound size={15} />
            API keys
          </h2>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Exchange a key for a 15-minute token at <code>POST /api/v1/auth/api-key/exchange</code>{" "}
            with header <code>X-API-Key</code>.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={start}>
          <Plus size={14} />
          New API key
        </Button>
      </header>

      {keys.length === 0 ? (
        <p className="px-4 py-8 text-center text-[13px] text-[var(--text-secondary)]">
          No API keys yet. Create one for a reporting script or integration.
        </p>
      ) : (
        <table className="w-full text-left text-sm">
          <thead className="text-[12px] uppercase tracking-[0.06em] text-[var(--text-secondary)]">
            <tr>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Key</th>
              <th className="px-4 py-2 font-medium">Scopes</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Last used</th>
              <th className="px-4 py-2 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {keys.map((key) => (
              <tr key={key.id} className="hover:bg-[var(--bg-subtle)]">
                <td className="px-4 py-3 font-medium">{key.name}</td>
                <td className="px-4 py-3">
                  <code className="mono text-[12px] text-[var(--text-secondary)]">
                    {key.prefix}…
                  </code>
                </td>
                <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">
                  {key.scopes.length} scope{key.scopes.length === 1 ? "" : "s"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`text-[12px] font-medium ${
                      STATUS_CLASSES[key.status] ?? "text-[var(--text-secondary)]"
                    }`}
                  >
                    {key.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">
                  {key.last_used_at ? formatDateTime(key.last_used_at) : "Never"}
                </td>
                <td className="px-4 py-3">
                  {key.status === "ACTIVE" ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setRevoking(key)}
                      disabled={pending !== null}
                    >
                      Revoke
                    </Button>
                  ) : (
                    <span className="text-[12px] text-[var(--text-tertiary)]">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {open ? (
        <Drawer
          title="New API key"
          subtitle="Shown once, then hashed at rest"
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
                  disabled={pending !== null || scopes.length === 0}
                >
                  {pending === "create" ? <Loader2 size={16} className="animate-spin" /> : null}
                  Create key
                </Button>
              ) : null}
            </div>
          }
        >
          {created ? (
            <div>
              <p className="text-[13px]">
                Copy the key for <span className="font-medium">{created.name}</span> now. It cannot
                be shown again.
              </p>
              <code className="mono mt-3 block break-all rounded-[var(--radius-md)] border bg-[var(--bg-subtle)] p-3 text-[12px]">
                {created.key}
              </code>
              <div className="mt-3 flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void navigator.clipboard?.writeText(created.key);
                    toast.success("Key copied");
                  }}
                >
                  <Copy size={14} />
                  Copy key
                </Button>
              </div>
              <p className="mt-4 text-[12px] text-[var(--text-secondary)]">
                Exchange it with{" "}
                <code>POST /api/v1/auth/api-key/exchange</code> and header{" "}
                <code>X-API-Key: {created.key.slice(0, 12)}…</code>. Cache the token until it
                expires (15 minutes).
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
                  placeholder="Reporting script"
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
                />
              </label>
              <label className="mt-3 block text-[12px] font-medium text-[var(--text-secondary)]">
                Expires in (days, blank for never)
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={expiresInDays}
                  onChange={(event) => setExpiresInDays(event.target.value)}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border px-3 text-[13px]"
                />
              </label>
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold">
                    Scopes ({scopes.length} selected)
                  </h3>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Filter permissions"
                    className="h-8 w-48 rounded-[var(--radius-md)] border px-2 text-[12px]"
                  />
                </div>
                <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                  A key can only hold permissions you already have.
                </p>
                <div className="mt-3 max-h-72 space-y-1 overflow-y-auto rounded-[var(--radius-md)] border p-2">
                  {visible.map((permission) => (
                    <label key={permission.code} className="flex items-start gap-2 p-1">
                      <input
                        type="checkbox"
                        checked={scopes.includes(permission.code)}
                        onChange={() => toggle(permission.code)}
                        className="mt-0.5"
                      />
                      <span className="min-w-0">
                        <code className="mono text-[12px]">{permission.code}</code>
                        {permission.description ? (
                          <span className="ml-2 text-[12px] text-[var(--text-secondary)]">
                            {permission.description}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  ))}
                  {visible.length === 0 ? (
                    <p className="p-2 text-[12px] text-[var(--text-tertiary)]">
                      No permissions match.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </Drawer>
      ) : null}

      {revoking ? (
        <ConfirmDialog
          title={`Revoke ${revoking.name}?`}
          body="Any client using this key stops being able to exchange it immediately. Tokens already issued expire within 15 minutes."
          confirmLabel="Revoke key"
          pending={pending === revoking.id}
          onConfirm={() => void revoke(revoking)}
          onCancel={() => setRevoking(null)}
        />
      ) : null}
    </section>
  );
}
