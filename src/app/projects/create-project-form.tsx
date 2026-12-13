"use client";

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { useToast } from "@/components/ui/toast";

const KEY_PATTERN = /^[A-Z][A-Z0-9]{1,9}$/;

type Team = { id: string; name: string };

export function CreateProjectForm({
  teams = [],
  canLinkTeams = false,
}: {
  teams?: Team[];
  canLinkTeams?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [key, setKey] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setName("");
    setKey("");
    setDescription("");
    setStartDate("");
    setEndDate("");
    setTeamIds([]);
  }

  function close() {
    if (pending) return;
    setOpen(false);
    setError(null);
  }

  function toggleTeam(id: string) {
    setTeamIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Give the project a name.");
      return;
    }
    if (!KEY_PATTERN.test(key)) {
      setError("The key must be 2–10 characters, start with a letter and use letters or digits.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError("The end date must be on or after the start date.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/session/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          key,
          description: description.trim() || null,
          start_date: startDate || null,
          end_date: endDate || null,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        detail?: string;
        data?: { id?: string };
      };
      if (!response.ok) {
        setError(body.detail ?? "The project could not be created.");
        return;
      }
      const projectId = body.data?.id;
      if (canLinkTeams && projectId && teamIds.length > 0) {
        const link = await fetch(`/api/session/projects/${projectId}/teams`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ team_ids: teamIds }),
        }).catch(() => null);
        if (!link?.ok) {
          toast.error(
            "Project created, teams not linked",
            "Add the teams from the project settings.",
          );
        }
      }
      toast.success("Project created", `${key} · ${name.trim()}`);
      setOpen(false);
      reset();
      router.refresh();
    } catch {
      setError("Cannot reach the server.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} />
        New project
      </Button>

      {open ? (
        <Drawer
          title="New project"
          subtitle="Projects"
          onClose={close}
          footer={
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={close} disabled={pending}>
                Cancel
              </Button>
              <Button
                size="sm"
                form="create-project"
                type="submit"
                disabled={pending || !name.trim() || !key}
              >
                {pending ? <Loader2 size={16} className="animate-spin" /> : null}
                Create project
              </Button>
            </div>
          }
        >
          <form id="create-project" onSubmit={onSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="project-name"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Name
              </label>
              <input
                id="project-name"
                autoFocus
                required
                maxLength={160}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Authentication"
                className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px]"
              />
            </div>

            <div>
              <label
                htmlFor="project-key"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Key
              </label>
              <input
                id="project-key"
                required
                maxLength={10}
                value={key}
                onChange={(event) => setKey(event.target.value.toUpperCase())}
                placeholder="AUTH"
                className="mono h-10 w-40 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px] uppercase"
              />
              <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                2–10 characters, starts with a letter; used as the item prefix (AUTH-1).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="project-start"
                  className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  Start date
                </label>
                <input
                  id="project-start"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px]"
                />
              </div>
              <div>
                <label
                  htmlFor="project-end"
                  className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  End date
                </label>
                <input
                  id="project-end"
                  type="date"
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                  className="h-10 w-full rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-3 text-[13px]"
                />
              </div>
            </div>

            {canLinkTeams && teams.length > 0 ? (
              <fieldset>
                <legend className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                  Teams
                </legend>
                <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-[var(--radius-md)] border bg-[var(--bg-surface)] p-3">
                  {teams.map((team) => (
                    <label key={team.id} className="flex items-center gap-2 text-[13px]">
                      <input
                        type="checkbox"
                        checked={teamIds.includes(team.id)}
                        onChange={() => toggleTeam(team.id)}
                      />
                      {team.name}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-tertiary)]">
                  Optional. Linked teams can be assigned this project&apos;s work.
                </p>
              </fieldset>
            ) : null}

            <div>
              <label
                htmlFor="project-description"
                className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]"
              >
                Description (optional)
              </label>
              <textarea
                id="project-description"
                rows={4}
                maxLength={4000}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What this project delivers…"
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
