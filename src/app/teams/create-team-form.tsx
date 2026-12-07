"use client";

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";

type User = { id: string; full_name: string; status: string };

export function CreateTeamForm({ users }: { users: User[] }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [leadId, setLeadId] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    if (pending) return;
    setOpen(false);
    setError(null);
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Give the team a name.");
      return;
    }
    setPending(true);
    const response = await fetch("/api/session/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        description: description.trim() || null,
        lead_id: leadId || null,
      }),
    }).catch(() => null);
    const body = response ? await response.json().catch(() => ({})) : {};
    if (!response || !response.ok) {
      setError(body.detail ?? "The team could not be created.");
      setPending(false);
      return;
    }
    toast.success("Team created", name.trim());
    setPending(false);
    setOpen(false);
    setName("");
    setDescription("");
    setLeadId("");
    router.refresh();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} />
        Create team
      </Button>

      {open ? (
        <Drawer
          title="Create team"
          subtitle="Teams"
          onClose={close}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={close} disabled={pending}>
                Cancel
              </Button>
              <Button
                size="sm"
                form="create-team"
                type="submit"
                disabled={pending || !name.trim()}
              >
                {pending ? <Loader2 size={16} className="animate-spin" /> : null}
                Create team
              </Button>
            </div>
          }
        >
          <form id="create-team" onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="team-name"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Team name
              </label>
              <input
                id="team-name"
                autoFocus
                required
                maxLength={120}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Platform"
                className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="team-lead"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Team lead
              </label>
              <select
                id="team-lead"
                value={leadId}
                onChange={(event) => setLeadId(event.target.value)}
                className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px]"
              >
                <option value="">You (default)</option>
                {users
                  .filter((user) => user.status === "ACTIVE")
                  .map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.full_name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="team-description"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Description (optional)
              </label>
              <textarea
                id="team-description"
                rows={4}
                maxLength={2000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Who this team is and what it owns…"
                className="w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 py-2 text-[13px]"
              />
            </div>

            {error ? (
              <p role="alert" className="text-[13px] text-[var(--danger-600)]">
                {error}
              </p>
            ) : null}
          </form>
        </Drawer>
      ) : null}
    </>
  );
}
